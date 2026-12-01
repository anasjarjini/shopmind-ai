package com.shopmind.backend.controller;

import com.shopmind.backend.dto.PersonalizedRecommendationResponse;
import com.shopmind.backend.entity.User;
import com.shopmind.backend.service.UserRecommendationService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recommendations")
@PreAuthorize("isAuthenticated()")
public class UserRecommendationController {
    private final UserRecommendationService service;

    public UserRecommendationController(UserRecommendationService service) {
        this.service = service;
    }

    @GetMapping("/for-you")
    public List<PersonalizedRecommendationResponse> forYou(@AuthenticationPrincipal User user,@RequestParam(defaultValue = "12") int limit) {
        return service.recommend(user.getUsername(), limit);
    }
}
