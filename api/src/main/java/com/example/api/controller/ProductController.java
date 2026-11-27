package com.example.api.controller;

import com.example.api.agregates.requests.ProductoRequest;
import com.example.api.agregates.requests.VarianteRequest;
import com.example.api.entity.Categorias;
import com.example.api.entity.Generos;
import com.example.api.entity.TipoProducto;
import com.example.api.entity.VarianteProducto;
import com.example.api.service.CategoriaService;
import com.example.api.service.GeneroService;
import com.example.api.service.ProductoService;
import com.example.api.service.VarianteService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductoService productoService;
    private final GeneroService generoService;
    private final VarianteService varianteService;
    private final CategoriaService categoriaService;

    @PostMapping("/create")
    private String createProducto(@RequestBody ProductoRequest productoRequest){
        return productoService.crearProducto(productoRequest);
    }

    @GetMapping("/lista")
    private List<TipoProducto> listaProductos(@RequestParam(required = false) Long categoriaId,
                                              @RequestParam(required = false) Long generoId,
                                              @RequestParam(required = false) String q){
        return productoService.listProductos(categoriaId, generoId, q);
    }

    @GetMapping("/{id:\\d+}")
    private TipoProducto obtenerProducto(@PathVariable Long id){
        return productoService.obtener(id);
    }

    // Body: {"categoriaId":1,"generoId":1,"nombreProducto":"...","descripcionProducto":"..."}
    @PutMapping("/{id:\\d+}")
    private TipoProducto actualizarProducto(@PathVariable Long id, @RequestBody ProductoRequest productoRequest){
        return productoService.actualizar(id, productoRequest);
    }

    @DeleteMapping("/{id:\\d+}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    private void eliminarProducto(@PathVariable Long id){
        productoService.eliminar(id);
    }

    @PostMapping("/{id}/variante")
    private VarianteProducto añadirVariante(@PathVariable String id, @ModelAttribute VarianteRequest varianteRequest) throws IOException {
        return varianteService.añadirVariante(id, varianteRequest);
    }

    @GetMapping("/{idProductoBase}/variantes")
    private List<VarianteProducto> variantesByProducto(@PathVariable Long idProductoBase){
        return varianteService.listVariantes(idProductoBase);
    }

    // Body: {"stock": 10}
    @PatchMapping("/variante/{codigo}/stock")
    private VarianteProducto actualizarStock(@PathVariable String codigo, @RequestBody java.util.Map<String, Integer> body){
        return varianteService.actualizarStock(codigo, body.get("stock"));
    }

    @GetMapping("/variante/{codigo}")
    private VarianteProducto obtenerVariante(@PathVariable String codigo){
        return varianteService.obtener(codigo);
    }

    // multipart: talla, color, precio, stock, foto1..3 (reemplazan), quitarFoto1..3
    @PutMapping("/variante/{codigo}")
    private VarianteProducto actualizarVariante(@PathVariable String codigo, @ModelAttribute VarianteRequest body) throws IOException {
        return varianteService.actualizar(codigo, body);
    }

    @DeleteMapping("/variante/{codigo}")
    private void eliminarVariante(@PathVariable String codigo){
        varianteService.eliminarVariante(codigo);
    }

    @GetMapping("/categorias")
    private List<Categorias> getCategorias(){
        return categoriaService.listCategorias();
    }

    @GetMapping("/generos")
    private List<Generos> getGeneros(){
        return generoService.listGeneros();
    }

}
