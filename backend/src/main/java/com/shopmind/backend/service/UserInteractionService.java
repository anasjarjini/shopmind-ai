package com.shopmind.backend.service;

import com.shopmind.backend.dto.InteractionRequest;
import com.shopmind.backend.repository.ProductRepository;
import com.shopmind.backend.repository.UserInteractionJdbcRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserInteractionService {
    private final UserInteractionJdbcRepository interactions;
    private final ProductRepository products;

    public UserInteractionService(UserInteractionJdbcRepository interactions, ProductRepository products) {
        this.interactions = interactions;
        this.products = products;
    }

    public void record(String userKey, InteractionRequest request) {
        if (userKey == null || userKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (!products.existsById(request.productId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Produit introuvable");
        }
        interactions.save(userKey, request.productId(), request.eventType());
    }

    public void clear(String userKey) {
        interactions.clearHistory(userKey);
    }
}
