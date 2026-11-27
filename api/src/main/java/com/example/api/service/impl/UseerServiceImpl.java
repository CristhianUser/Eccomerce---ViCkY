package com.example.api.service.impl;

import com.example.api.repository.UserRepository;
import com.example.api.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UseerServiceImpl implements UserService {
    private final UserRepository userRepository;

    @Override
    public UserDetailsService userDetailsService() {
        return new UserDetailsService() {
            @Override
            public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
                var usuario = userRepository.findByEmail(username);
                if (usuario == null) throw new UsernameNotFoundException("Usuario no encontrado");
                return usuario;
            }
        };
    }
}
