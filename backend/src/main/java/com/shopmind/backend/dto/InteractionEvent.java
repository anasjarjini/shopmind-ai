package com.shopmind.backend.dto;

import java.time.Instant;

public record InteractionEvent(long productId, String eventType, Instant createdAt) {}
