package com.shopmind.backend.dto;

import java.util.List;

public record PersonalizedAiRequest(List<InteractionEvent> interactions, int limit) {}
