package com.example.api.service.impl;

import com.example.api.agregates.requests.VarianteRequest;
import com.example.api.entity.TipoProducto;
import com.example.api.entity.VarianteProducto;
import com.example.api.repository.TipoProductoRepository;
import com.example.api.repository.VarianteProductoRepository;
import com.example.api.service.UploadFile;
import com.example.api.service.VarianteService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VarianteServiceImpl implements VarianteService {

    private final TipoProductoRepository tipoProductoRepository;
    private final VarianteProductoRepository varianteProductoRepository;
    private final UploadFile uploadFile;
    private final com.example.api.repository.DetalleVentaRepository detalleVentaRepository;

    @Override
    public List<VarianteProducto> listVariantes(Long idProductoBase) {
        return varianteProductoRepository.findByTipoProductoId(idProductoBase);
    }

    @Override
    @Transactional
    public VarianteProducto añadirVariante(String idTipoProducto, VarianteRequest varianteRequest) throws IOException {
        TipoProducto producto = tipoProductoRepository.findByCodigoProducto(idTipoProducto);
        if (producto == null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Producto no encontrado: " + idTipoProducto);
        }
        VarianteProducto varianteProducto = getEntity(producto, varianteRequest);
        if (varianteProductoRepository.findByCodigoVariante(varianteProducto.getCodigoVariante()) != null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Ya existe una variante con esa talla y color");
        }
        producto.agregarVariante(varianteProducto);
        return varianteProductoRepository.save(varianteProducto); // guardar la variante directo para que la respuesta traiga su id
    }

    @Override
    public VarianteProducto actualizarStock(String codigoVariante, Integer nuevoStock) {
        if (nuevoStock == null || nuevoStock < 0) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "El stock no puede ser negativo");
        }
        VarianteProducto varianteActualizarStock = buscar(codigoVariante);
        varianteActualizarStock.setStock(nuevoStock);
        varianteActualizarStock.setEstado(nuevoStock > 0);
        return varianteProductoRepository.save(varianteActualizarStock);
    }

    @Transactional
    @Override
    public void eliminarVariante(String idVarianteProducto) {
        VarianteProducto variante = buscar(idVarianteProducto);
        if (detalleVentaRepository.existsByVarianteProductoCodigoVariante(idVarianteProducto)) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "No se puede eliminar: la variante tiene ventas registradas. Pon su stock en 0.");
        }
        TipoProducto productoVinculado = variante.getTipoProducto();
        productoVinculado.removerVariante(variante);
        varianteProductoRepository.deleteByCodigoVariante(idVarianteProducto);
    }

    @Override
    public VarianteProducto obtener(String codigoVariante) {
        return buscar(codigoVariante);
    }

    // Talla y color forman el código: si cambian se regenera, salvo que la variante ya tenga ventas
    @Override
    @Transactional
    public VarianteProducto actualizar(String codigoVariante, VarianteRequest r) throws IOException {
        if (r.getPrecio() == null || r.getPrecio() <= 0) throw error(org.springframework.http.HttpStatus.BAD_REQUEST, "El precio debe ser mayor a 0");
        if (r.getStock() == null || r.getStock() < 0) throw error(org.springframework.http.HttpStatus.BAD_REQUEST, "El stock no puede ser negativo");
        if (r.getTalla() == null || r.getTalla().isBlank() || r.getColor() == null || r.getColor().isBlank())
            throw error(org.springframework.http.HttpStatus.BAD_REQUEST, "Talla y color son obligatorios");
        VarianteProducto v = buscar(codigoVariante);
        String nuevoCodigo = codigo(v.getTipoProducto(), r);
        if (!nuevoCodigo.equals(v.getCodigoVariante())) {
            if (detalleVentaRepository.existsByVarianteProductoCodigoVariante(codigoVariante))
                throw error(org.springframework.http.HttpStatus.CONFLICT, "La variante tiene ventas: no se puede cambiar su talla o color. Crea otra variante.");
            if (varianteProductoRepository.findByCodigoVariante(nuevoCodigo) != null)
                throw error(org.springframework.http.HttpStatus.CONFLICT, "Ya existe otra variante con esa talla y color");
            v.setCodigoVariante(nuevoCodigo);
            v.setBarras(nuevoCodigo);
        }
        v.setTalla(r.getTalla().trim());
        v.setColor(r.getColor().trim());
        v.setPrecio(r.getPrecio());
        v.setStock(r.getStock());
        v.setEstado(r.getStock() > 0);
        v.setFoto1(foto(v.getFoto1(), r.getFoto1(), r.getQuitarFoto1()));
        v.setFoto2(foto(v.getFoto2(), r.getFoto2(), r.getQuitarFoto2()));
        v.setFoto3(foto(v.getFoto3(), r.getFoto3(), r.getQuitarFoto3()));
        return varianteProductoRepository.save(v);
    }

    // Archivo nuevo reemplaza; "quitar" borra; si no, se queda la actual
    private String foto(String actual, org.springframework.web.multipart.MultipartFile nueva, Boolean quitar) throws IOException {
        if (nueva != null && !nueva.isEmpty()) return uploadFile.mapUrlBySaveFile(nueva);
        return Boolean.TRUE.equals(quitar) ? null : actual;
    }

    private static org.springframework.web.server.ResponseStatusException error(org.springframework.http.HttpStatus s, String m) {
        return new org.springframework.web.server.ResponseStatusException(s, m);
    }

    private static String codigo(TipoProducto producto, VarianteRequest r) {
        String c = r.getColor().trim(), t = r.getTalla().trim();
        return producto.getCodigoProducto() + "-" + (c.length() >= 3 ? c.substring(0, 3) : c).toUpperCase() + "-" + t.toUpperCase();
    }

    private VarianteProducto buscar(String codigoVariante) {
        VarianteProducto v = varianteProductoRepository.findByCodigoVariante(codigoVariante);
        if (v == null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Variante no encontrada: " + codigoVariante);
        }
        return v;
    }

    public VarianteProducto getEntity(TipoProducto producto,VarianteRequest varianteRequest) throws IOException {
        VarianteProducto variante = new VarianteProducto();
        String codigo = codigo(producto, varianteRequest);
        variante.setCodigoVariante(codigo);
        variante.setBarras(codigo);
        variante.setTalla(varianteRequest.getTalla());
        variante.setColor(varianteRequest.getColor());
        variante.setPrecio(varianteRequest.getPrecio());
        variante.setStock(varianteRequest.getStock());
        boolean estado = varianteRequest.getStock() > 0 ? true : false;
        variante.setEstado(estado);
        variante.setFoto1(uploadFile.mapUrlBySaveFile(varianteRequest.getFoto1()));
        variante.setFoto2(uploadFile.mapUrlBySaveFile(varianteRequest.getFoto2()));
        variante.setFoto3(uploadFile.mapUrlBySaveFile(varianteRequest.getFoto3()));
        return variante;
    }

}
