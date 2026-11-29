package com.example.api.entity;

import java.util.Set;

// Roles fijos. Sus permisos viven en la BD (Rol.permisos) y se editan desde el panel;
// aquí solo están los valores iniciales que siembra el Initializer.
public enum Role {
    USER(Set.of(Permiso.PEDIDO_CREAR, Permiso.PEDIDO_VER, Permiso.METODO_PAGO_GESTIONAR)),
    MANAGER(Set.of(Permiso.PEDIDO_CREAR, Permiso.PEDIDO_VER, Permiso.METODO_PAGO_GESTIONAR,
            Permiso.PRODUCTO_VER, Permiso.PRODUCTO_CREAR, Permiso.STOCK_ACTUALIZAR, Permiso.PEDIDO_VER_TODOS)),
    ADMIN(Set.of(Permiso.values()));

    private final Set<Permiso> permisosIniciales;

    Role(Set<Permiso> permisosIniciales) { this.permisosIniciales = permisosIniciales; }

    public Set<Permiso> getPermisosIniciales() { return permisosIniciales; }

    // Cada módulo tiene un permiso "ver" que decide si el módulo aparece en el front
    public enum Permiso {
        PEDIDO_CREAR("Tienda", "Comprar (confirmar pedido)"),
        PEDIDO_VER("Tienda", "Ver el módulo Mis pedidos"),
        PEDIDO_VER_TODOS("Pedidos", "Ver el módulo Pedidos (todos los pedidos)"),
        PEDIDO_APROBAR("Pedidos", "Aprobar o rechazar pedidos"),
        METODO_PAGO_GESTIONAR("Tienda", "Agregar y eliminar métodos de pago"),
        PRODUCTO_VER("Productos", "Ver el módulo Productos del panel"),
        PRODUCTO_CREAR("Productos", "Crear, editar y eliminar productos y variantes"),
        STOCK_ACTUALIZAR("Productos", "Cambiar el stock"),
        VARIANTE_ELIMINAR("Productos", "Eliminar variantes"),
        USUARIO_LISTAR("Usuarios", "Ver el módulo Usuarios"),
        ADMIN_CREAR("Usuarios", "Crear administradores"),
        SEDE_GESTIONAR("Sedes", "Ver el módulo Sedes y gestionar las sedes"),
        PERMISOS_GESTIONAR("Permisos", "Ver el módulo Permisos y cambiar permisos");

        private final String modulo;
        private final String descripcion;

        Permiso(String modulo, String descripcion) { this.modulo = modulo; this.descripcion = descripcion; }

        public String getModulo() { return modulo; }
        public String getDescripcion() { return descripcion; }
    }
}
