package com.shopmind.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record InteractionRequest(
        @NotNull @Positive Long productId,
        @NotNull InteractionType eventType
) {}
