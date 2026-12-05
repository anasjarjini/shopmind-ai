package com.shopmind.backend.repository;

import com.shopmind.backend.dto.InteractionEvent;
import com.shopmind.backend.dto.InteractionType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public class UserInteractionJdbcRepository {

    private final JdbcTemplate jdbc;

    public UserInteractionJdbcRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean hasHidden(String userKey, long productId) {
        Boolean value = jdbc.queryForObject(
            "SELECT EXISTS (SELECT 1 FROM user_interactions WHERE user_key=? AND product_id=? AND event_type='NOT_INTERESTED')",
            Boolean.class, userKey, productId);
        return Boolean.TRUE.equals(value);
    }

    @Transactional
    public void save(String userKey, long productId, InteractionType eventType) {
        if (eventType == InteractionType.NOT_INTERESTED) {
            // Réinitialise les signaux positifs pour ce produit.
            jdbc.update("DELETE FROM user_interactions WHERE user_key=? AND product_id=?", userKey, productId);
        } else if (eventType == InteractionType.FAVORITE) {
            // Un favori explicite peut lever un ancien 'pas intéressé'.
            jdbc.update("DELETE FROM user_interactions WHERE user_key=? AND product_id=? AND event_type='NOT_INTERESTED'", userKey, productId);
            Boolean exists = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM user_interactions WHERE user_key=? AND product_id=? AND event_type='FAVORITE')",Boolean.class, userKey, productId);
            if (Boolean.TRUE.equals(exists)) return;
        } else {
            // Ne pas réactiver un produit rejeté à cause d'une simple vue.
            if (hasHidden(userKey, productId)) return;
            Boolean recent = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM user_interactions " +
                "WHERE user_key=? AND product_id=? AND event_type='VIEW' " +
                "AND created_at >= NOW() - INTERVAL '10 minutes')",
                Boolean.class, userKey, productId
            );
            if (Boolean.TRUE.equals(recent)) return;
        }
        jdbc.update(
            "INSERT INTO user_interactions(user_key, product_id, event_type) VALUES (?, ?, ?)",
            userKey, productId, eventType.name()
        );
    }

    public List<InteractionEvent> findRecent(String userKey) {
        return jdbc.query(
            "SELECT product_id, event_type, created_at FROM user_interactions " +
            "WHERE user_key=? ORDER BY created_at DESC, id DESC LIMIT 200",
            (rs, rowNumber) -> new InteractionEvent(
                rs.getLong("product_id"),
                rs.getString("event_type"),
                rs.getTimestamp("created_at").toInstant()
            ),
            userKey
        );
    }

    public void clearHistory(String userKey) {
        jdbc.update("DELETE FROM user_interactions WHERE user_key=?", userKey);
    }
}
