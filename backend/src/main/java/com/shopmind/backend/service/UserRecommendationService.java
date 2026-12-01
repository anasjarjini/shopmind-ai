package com.shopmind.backend.service;

import com.shopmind.backend.dto.PersonalizedRecommendationResponse;
import com.shopmind.backend.repository.UserInteractionJdbcRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@Service
public class UserRecommendationService {

    private final UserInteractionJdbcRepository interactions;
    private final PersonalizedAiClient ai;
    private final ProductService productService;

    public UserRecommendationService(UserInteractionJdbcRepository interactions,PersonalizedAiClient ai,ProductService productService) {
        this.interactions = interactions;
        this.ai = ai;
        this.productService = productService;
    }

    public List<PersonalizedRecommendationResponse> recommend(String userKey, int limit) {
        if (userKey == null || userKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (limit < 1 || limit > 24) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"limit doit être compris entre 1 et 24");
        }

        var response = ai.recommend(interactions.findRecent(userKey), limit);
        var results = new ArrayList<PersonalizedRecommendationResponse>();
        for (var item : response.recommendations()) {
            // Réutilise le ProductService existant : images, prix et description réels.
            // 'Object' évite de supposer le package/type exact de ProductResponse.
            Object product = productService.getProductById(item.productId());
            results.add(new PersonalizedRecommendationResponse(item.productId(), item.similarityScore(), item.reason(), product));
        }
        return results;
    }
}
