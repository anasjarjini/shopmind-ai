package com.shopmind.backend.dto;

import java.util.List;

public record PersonalizedAiResponse(List<Item> recommendations) {
    public record Item(long productId, double similarityScore, String reason) {}
}
