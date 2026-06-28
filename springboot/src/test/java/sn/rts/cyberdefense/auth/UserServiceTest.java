package sn.rts.cyberdefense.auth;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock  AppUserRepository repo;
    @Mock  PasswordEncoder   encoder;
    @InjectMocks UserService  service;

    private UserService.CreateRequest req(String username, String password, String role) {
        return new UserService.CreateRequest(username, password, role, "note");
    }

    @Test
    void rejectsTooShortPassword() {
        assertThrows(UserService.BusinessException.class,
                () -> service.create(req("john", "123", "VIEWER")));
        verify(repo, never()).save(any());
    }

    @Test
    void rejectsInvalidRole() {
        assertThrows(UserService.BusinessException.class,
                () -> service.create(req("john", "password123", "SUPERADMIN")));
    }

    @Test
    void rejectsInvalidUsername() {
        assertThrows(UserService.BusinessException.class,
                () -> service.create(req("ab", "password123", "VIEWER")));      // trop court
        assertThrows(UserService.BusinessException.class,
                () -> service.create(req("john doe", "password123", "VIEWER"))); // espace interdit
    }

    @Test
    void rejectsDuplicateUsername() {
        when(repo.existsByUsernameIgnoreCase("john")).thenReturn(true);

        assertThrows(UserService.ConflictException.class,
                () -> service.create(req("john", "password123", "ANALYSTE")));
    }

    @Test
    void createsValidUserWithEncodedPassword() {
        when(repo.existsByUsernameIgnoreCase("John")).thenReturn(false);
        when(encoder.encode("password123")).thenReturn("HASH");
        when(repo.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));

        UserService.UserDto dto = service.create(req("John", "password123", "analyste"));

        assertEquals("john", dto.username());     // normalisé en minuscules
        assertEquals("ANALYSTE", dto.role());      // normalisé en majuscules
        verify(encoder).encode("password123");     // mot de passe jamais stocké en clair
    }

    @Test
    void cannotDeleteAdminAccount() {
        AppUser admin = AppUser.builder().id(1L).username("admin").role("ADMIN").active(true).build();
        when(repo.findById(1L)).thenReturn(java.util.Optional.of(admin));

        assertThrows(UserService.BusinessException.class, () -> service.delete(1L));
        verify(repo, never()).delete(any());
    }

    @Test
    void authenticateRejectsDisabledAccount() {
        AppUser user = AppUser.builder().username("viewer").passwordHash("h").role("VIEWER").active(false).build();
        when(repo.findByUsernameIgnoreCase("viewer")).thenReturn(java.util.Optional.of(user));

        assertThrows(UserService.AuthException.class,
                () -> service.authenticate("viewer", "whatever"));
    }

    @Test
    void authenticateRejectsWrongPassword() {
        AppUser user = AppUser.builder().username("viewer").passwordHash("hash").role("VIEWER").active(true).build();
        when(repo.findByUsernameIgnoreCase("viewer")).thenReturn(java.util.Optional.of(user));
        when(encoder.matches(anyString(), eq("hash"))).thenReturn(false);

        assertThrows(UserService.AuthException.class,
                () -> service.authenticate("viewer", "bad"));
    }
}
