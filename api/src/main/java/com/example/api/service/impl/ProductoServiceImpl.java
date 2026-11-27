package com.example.api.service.impl;

import com.example.api.agregates.requests.ProductoRequest;
import com.example.api.entity.*;
import com.example.api.repository.CategoriaRepository;
import com.example.api.repository.DetalleVentaRepository;
import com.example.api.repository.GeneroRepository;
import com.example.api.repository.TipoProductoRepository;
import com.example.api.service.ProductoService;
import com.example.api.service.UploadFile;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductoServiceImpl implements ProductoService {

    private final CategoriaRepository categoriaRepository;
    private final GeneroRepository generoRepository;
    private final TipoProductoRepository tipoProductoRepository;
    private final UploadFile uploadFile;
    private final DetalleVentaRepository detalleVentaRepository;

    @Transactional
    @Override
    public String crearProducto(ProductoRequest productoRequest) {
        TipoProducto producto = new TipoProducto();
        String codigo = UUID.randomUUID().toString().replace("-", "").substring(0, 5);
        Categorias categoria = getCategoria(productoRequest.getCategoriaId());
        Generos genero = getGenero(productoRequest.getGeneroId());
        String categoriaNombre = categoria.getNombreCategoria().substring(0,3);
        String idProductoBase = categoriaNombre + "-" + genero.getNombreGenero() + "-" + codigo;
        producto.setCodigoProducto(idProductoBase);
        producto.setNombreProducto(productoRequest.getNombreProducto());
        producto.setCategoria(categoria);
        producto.setGenero(genero);
        producto.setDescripcionProducto(productoRequest.getDescripcionProducto());

        if(productoRequest.getVarianteRequestSet() != null && !productoRequest.getVarianteRequestSet().isEmpty()){
            productoRequest.getVarianteRequestSet().forEach(variante -> {
                VarianteProducto nuevaVariante = new VarianteProducto();
                String prefijoColor = variante.getColor().trim().length() >= 3
                        ? variante.getColor().substring(0,3).toUpperCase() : variante.getColor().toUpperCase();
                String prefijoTalla = variante.getTalla().trim().length() > 0
                        ? variante.getTalla().toUpperCase() : "";
                String idVariante = idProductoBase + "-" + prefijoColor + "-" + prefijoTalla;
                boolean estado = variante.getStock() > 0 ? true : false;
                nuevaVariante.setCodigoVariante(idVariante);
                nuevaVariante.setBarras(idVariante);
                nuevaVariante.setTalla(variante.getTalla());
                nuevaVariante.setColor(variante.getColor());
                nuevaVariante.setStock(variante.getStock());
                nuevaVariante.setPrecio(variante.getPrecio());
                nuevaVariante.setEstado(estado);
                try {
                    nuevaVariante.setFoto1(uploadFile.mapUrlBySaveFile(variante.getFoto1()));
                    nuevaVariante.setFoto2(uploadFile.mapUrlBySaveFile(variante.getFoto2()));
                     nuevaVariante.setFoto3(uploadFile.mapUrlBySaveFile(variante.getFoto3()));
                } catch (Exception e) {
                    throw new RuntimeException("Error al procesar una de las imagenes: ", e);
                }
                producto.agregarVariante(nuevaVariante);
            });
        }
        tipoProductoRepository.save(producto);
        return "Se guardo de manera correcta el producto: "+idProductoBase;
    }

    @Override
    // shortcut: filtra en memoria; si el catálogo pasa de unos miles de productos, mover a una query con Specification
    public List<TipoProducto> listProductos(Long categoriaId, Long generoId, String q) {
        String texto = q == null ? "" : q.trim().toLowerCase();
        return tipoProductoRepository.findAll().stream()
                .filter(p -> categoriaId == null || p.getCategoria().getId().equals(categoriaId))
                .filter(p -> generoId == null || p.getGenero().getId().equals(generoId))
                .filter(p -> texto.isEmpty()
                        || p.getNombreProducto().toLowerCase().contains(texto)
                        || (p.getDescripcionProducto() != null && p.getDescripcionProducto().toLowerCase().contains(texto)))
                .toList();
    }

    @Override
    public TipoProducto obtener(Long id) {
        return tipoProductoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no encontrado: " + id));
    }

    // El código del producto no cambia (lo usan variantes, carritos y ventas); se editan los datos visibles
    @Transactional
    @Override
    public TipoProducto actualizar(Long id, ProductoRequest req) {
        TipoProducto producto = obtener(id);
        if (req.getNombreProducto() == null || req.getNombreProducto().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre del producto es obligatorio");
        }
        if (req.getCategoriaId() != null) producto.setCategoria(getCategoria(req.getCategoriaId()));
        if (req.getGeneroId() != null) producto.setGenero(getGenero(req.getGeneroId()));
        producto.setNombreProducto(req.getNombreProducto().trim());
        producto.setDescripcionProducto(req.getDescripcionProducto());
        return tipoProductoRepository.save(producto);
    }

    @Transactional
    @Override
    public void eliminar(Long id) {
        TipoProducto producto = obtener(id);
        if (detalleVentaRepository.existsByVarianteProductoTipoProductoId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede eliminar: el producto tiene ventas registradas");
        }
        tipoProductoRepository.delete(producto); // cascade ALL borra sus variantes
    }

    public Categorias getCategoria(Long categoriaId){
        return categoriaRepository.findById(categoriaId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no encontrada: " + categoriaId));
    }

    public Generos getGenero(Long generoId){
        return generoRepository.findById(generoId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Género no encontrado: " + generoId));
    }

}
