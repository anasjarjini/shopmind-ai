package com.shopmind.backend.dto;

/** Object sert uniquement à ne pas imposer un type de ProductResponse non vérifié.
 *  Le résultat est l'objet réel renvoyé par ProductService.getProductById().
 */
public record PersonalizedRecommendationResponse(
        long productId,
        double similarityScore,
        String reason,
        Object product
) {}
