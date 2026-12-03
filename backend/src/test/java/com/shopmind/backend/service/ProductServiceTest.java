package com.shopmind.backend.service;

import com.shopmind.backend.dto.ProductCardResponse;
import com.shopmind.backend.dto.ProductResponse;
import com.shopmind.backend.entity.Category;
import com.shopmind.backend.entity.Product;
import com.shopmind.backend.repository.CategoryRepository;
import com.shopmind.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private ProductService productService;

    @Test
    void getAdminProductCards_normalizesNameAndReturnsInactiveProducts() {
        ProductCardResponse card = new ProductCardResponse(
                10L, "Hidden Mouse", "Logitech", new BigDecimal("49.99"),
                0, false, 4L, "Accessories", "https://example.com/1.jpg", null, null
        );
        Page<ProductCardResponse> page = new PageImpl<>(List.of(card));
        when(productRepository.findAdminProductCards(eq("mouse"), eq(4L), eq(false), eq(PageRequest.of(0, 12))))
                .thenReturn(page);

        Page<ProductCardResponse> result = productService.getAdminProductCards("  mouse  ", 4L, false, 0, 12);

        assertEquals(1, result.getTotalElements());
        assertFalse(result.getContent().get(0).getActive());
    }

    @Test
    void updateProductStatus_updatesActiveFlag() {
        Category category = Category.builder().id(1L).name("Laptops").build();
        Product product = Product.builder()
                .id(5L)
                .name("Pro Laptop")
                .brand("Acer")
                .price(new BigDecimal("999.00"))
                .active(true)
                .category(category)
                .build();

        when(productRepository.findWithImagesById(5L)).thenReturn(Optional.of(product));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductResponse response = productService.updateProductStatus(5L, false);

        assertFalse(response.getActive());
        verify(productRepository).saveAndFlush(product);
    }

    @Test
    void deleteProduct_throwsConflictWhenReferencedByOrdersOrCarts() {
        Product product = Product.builder().id(9L).name("Ordered Item").price(new BigDecimal("25.00")).build();
        when(productRepository.findById(9L)).thenReturn(Optional.of(product));
        doThrow(new DataIntegrityViolationException("fk violation")).when(productRepository).flush();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> productService.deleteProduct(9L)
        );

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getReason().contains("Deactivate it instead"));
    }
}
