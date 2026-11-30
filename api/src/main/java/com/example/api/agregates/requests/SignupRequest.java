package com.example.api.agregates.requests;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SignupRequest {
    private String numDoc;
    // Solo el registro de clientes los usa; el de admins los toma de RENIEC
    private String nombres;
    private String apellidoPaterno;
    private String apellidoMaterno;
    private String email;
    private String password;
}
