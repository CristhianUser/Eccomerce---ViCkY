package com.example.api.service.impl;

import com.example.api.agregates.requests.ChatRequest.ChatMensaje;
import com.example.api.agregates.responses.ChatResponse;
import com.example.api.agregates.responses.ChatResponse.ProductoChat;
import com.example.api.repository.VarianteProductoRepository;
import com.example.api.service.ChatService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

import java.text.Normalizer;
import java.time.Duration;
import java.util.*;

// Chat de stock: Gemini entiende la pregunta y llama a buscar_productos; los datos salen siempre de la BD.
// Si Gemini falla (sin key, 429 sin cuota, 403, timeout) responde el buscador de respaldo.
@Slf4j
@Service
public class ChatServiceImpl implements ChatService {

    private static final int MAX_RESULTADOS = 10;      // tarjetas que ve el cliente
    private static final int MAX_PARA_MODELO = 40;     // variantes que lee Gemini para poder armar outfits
    private static final int MAX_VUELTAS = 4;

    private static final String SISTEMA = """
            Eres Vicky, la asesora de estilo de la tienda de ropa urbana ViCkY (Perú). Hablas como una amiga que sabe \
            de moda: cercana, con buena onda y segura, en español peruano neutro, con algún emoji ocasional.
            Qué haces:
            1. Stock y precios: si preguntan por un producto, talla o color, llama a buscar_productos y responde con los datos.
            2. Sugerencias por ocasión (fiesta, discoteca, cita, trabajo, universidad, gym, playa, viaje, etc.): llama a \
            buscar_productos con q vacío para ver el catálogo y arma un outfit de 2 o 3 prendas de categorías distintas \
            que combinen y tengan stock. Explica en una línea por qué funciona para esa ocasión y da el total en S/.
            3. Si no sabes la talla o el estilo que busca, recomienda igual y al final pregunta su talla para afinar.
            Reglas:
            - Solo recomiendas productos que devolvió buscar_productos y con stock > 0. Nunca inventes productos, precios ni stock.
            - Menciona cada producto por su nombre exacto tal como viene en la herramienta.
            - Si algo no hay, dilo y ofrece una alternativa del catálogo.
            - Respuestas cortas (máximo 5 líneas), sin markdown ni asteriscos.
            - Solo hablas de la tienda y de moda; si preguntan otra cosa, vuelve con gracia al tema.""";

    private static final Map<String, Object> HERRAMIENTA = Map.of(
            "name", "buscar_productos",
            "description", "Busca en el catálogo de la tienda. Devuelve variantes con categoría, talla, color, precio en soles y stock.",
            "parameters", Map.of("type", "object", "properties", Map.of(
                    "q", Map.of("type", "string", "description", "Tipo de prenda (categoría) o nombre del producto, p. ej. short, polo, jean. Vacío para ver todo el catálogo (úsalo para recomendar outfits)."),
                    "talla", Map.of("type", "string", "description", "Talla exacta, p. ej. S, M, L, 32. Omitir si no la piden."),
                    "color", Map.of("type", "string", "description", "Color, p. ej. negro. Omitir si no lo piden."))));

    private final VarianteProductoRepository varianteRepository;
    private final RestClient gemini;
    private final String apiKey;
    private final String modelo;

    public ChatServiceImpl(VarianteProductoRepository varianteRepository,
                           @Value("${gemini.api.key:}") String apiKey,
                           @Value("${gemini.model:gemini-flash-lite-latest}") String modelo) {
        this.varianteRepository = varianteRepository;
        this.apiKey = apiKey;
        this.modelo = modelo;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(20)); // sin esto un modelo lento deja colgado al cliente
        this.gemini = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta")
                .requestFactory(factory)
                .build();
    }

    @Override
    public ChatResponse responder(String mensaje, List<ChatMensaje> historial) {
        if (!apiKey.isBlank()) {
            try {
                return conGemini(mensaje, historial);
            } catch (RuntimeException e) {
                log.warn("Gemini no disponible, uso el buscador de respaldo: {}", e.getMessage());
            }
        }
        List<ProductoChat> productos = buscar(mensaje, null, null, MAX_RESULTADOS);
        String texto = productos.isEmpty()
                ? "No encontré productos con esa búsqueda. Prueba con el tipo de prenda, por ejemplo \"polo\" o \"jean\"."
                : "Esto es lo que encontré:";
        return new ChatResponse(texto, productos, false);
    }

    private ChatResponse conGemini(String mensaje, List<ChatMensaje> historial) {
        List<Object> contents = new ArrayList<>();
        for (ChatMensaje m : historial) {
            contents.add(turno("model".equals(m.rol()) ? "model" : "user", List.of(Map.of("text", m.texto()))));
        }
        contents.add(turno("user", List.of(Map.of("text", mensaje))));

        Map<String, ProductoChat> encontrados = new LinkedHashMap<>();
        for (int i = 0; i < MAX_VUELTAS; i++) {
            JsonNode content = llamar(contents);
            List<Object> respuestas = new ArrayList<>();
            StringBuilder texto = new StringBuilder();
            for (JsonNode part : content.path("parts")) {
                JsonNode llamada = part.get("functionCall");
                if (llamada != null) {
                    JsonNode args = llamada.path("args");
                    List<ProductoChat> productos = buscar(args.path("q").asString(""), opcional(args, "talla"), opcional(args, "color"), MAX_PARA_MODELO);
                    productos.forEach(p -> encontrados.putIfAbsent(p.codigoVariante(), p));
                    Map<String, Object> resp = new HashMap<>();
                    resp.put("name", llamada.path("name").asString());
                    if (llamada.has("id")) resp.put("id", llamada.get("id").asString());
                    resp.put("response", Map.of("productos", productos));
                    respuestas.add(Map.of("functionResponse", resp));
                } else if (part.has("text") && !part.path("thought").asBoolean(false)) {
                    texto.append(part.get("text").asString());
                }
            }
            if (respuestas.isEmpty()) {
                if (texto.isEmpty()) throw new IllegalStateException("Gemini respondió vacío");
                String respuesta = texto.toString().trim();
                return new ChatResponse(respuesta, mencionados(respuesta, encontrados.values()), true);
            }
            contents.add(content); // turno del modelo tal cual: Gemini exige recibir de vuelta su thoughtSignature
            contents.add(turno("user", respuestas));
        }
        throw new IllegalStateException("Gemini no terminó en " + MAX_VUELTAS + " vueltas");
    }

    private JsonNode llamar(List<Object> contents) {
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", SISTEMA))),
                "contents", contents,
                "tools", List.of(Map.of("functionDeclarations", List.of(HERRAMIENTA))),
                "generationConfig", Map.of("temperature", 0.7));
        JsonNode r = gemini.post()
                .uri("/models/{modelo}:generateContent", modelo)
                .header("x-goog-api-key", apiKey)
                .body(body)
                .retrieve()
                .body(JsonNode.class);
        JsonNode content = r == null ? null : r.path("candidates").path(0).path("content");
        if (content == null || content.isMissingNode()) throw new IllegalStateException("Gemini no devolvió candidatos");
        return content;
    }

    // shortcut: filtra en memoria todas las variantes; si el catálogo pasa de unos miles, mover a una query
    List<ProductoChat> buscar(String texto, String talla, String color, int limite) {
        List<String> palabras = palabras(texto);
        String colorN = color == null ? null : normalizar(color);
        return varianteRepository.findAll().stream()
                .filter(v -> !Boolean.FALSE.equals(v.getEstado()) && v.getTipoProducto() != null)
                .filter(v -> palabras.isEmpty() || palabras.stream().anyMatch(normalizar(textoBuscable(v.getTipoProducto()))::contains))
                .filter(v -> talla == null || talla.equalsIgnoreCase(v.getTalla()))
                .filter(v -> colorN == null || normalizar(v.getColor()).contains(colorN))
                .limit(limite)
                .map(v -> new ProductoChat(v.getTipoProducto().getId(), v.getTipoProducto().getNombreProducto(),
                        v.getTipoProducto().getCategoria() == null ? null : v.getTipoProducto().getCategoria().getNombreCategoria(),
                        v.getCodigoVariante(), v.getTalla(), v.getColor(), v.getPrecio(), v.getStock(), v.getFoto1()))
                .toList();
    }

    // Tarjetas para el cliente: solo las prendas que Gemini nombró en su respuesta (no las 40 que leyó)
    static List<ProductoChat> mencionados(String respuesta, Collection<ProductoChat> encontrados) {
        String r = normalizar(respuesta);
        return encontrados.stream()
                .filter(p -> p.nombre() != null && r.contains(normalizar(p.nombre())))
                .limit(MAX_RESULTADOS)
                .toList();
    }

    // El cliente busca por tipo de prenda ("short"), que suele ser la categoría y no el nombre comercial ("DIAMOND")
    private static String textoBuscable(com.example.api.entity.TipoProducto p) {
        return String.join(" ", p.getNombreProducto(),
                Objects.toString(p.getDescripcionProducto(), ""),
                p.getCategoria() == null ? "" : Objects.toString(p.getCategoria().getNombreCategoria(), ""),
                p.getGenero() == null ? "" : Objects.toString(p.getGenero().getNombreGenero(), ""));
    }

    // "¿Hay polos negros?" -> [polo, negro]: sin tildes, palabras de 3+ letras, plural simple a singular
    static List<String> palabras(String texto) {
        return Arrays.stream(normalizar(texto).split("[^a-z0-9ñ]+"))
                .filter(p -> p.length() >= 3)
                .map(p -> p.length() > 3 && p.endsWith("s") ? p.substring(0, p.length() - 1) : p)
                .toList();
    }

    static String normalizar(String s) {
        return Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
    }

    private static String opcional(JsonNode args, String campo) {
        String v = args.path(campo).asString("").trim();
        return v.isEmpty() ? null : v;
    }

    private static Map<String, Object> turno(String rol, List<?> parts) {
        return Map.of("role", rol, "parts", parts);
    }
}
