package demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import static org.springframework.security.config.Customizer.withDefaults;

@SpringBootApplication
@EnableScheduling
public class Platform {
    public static void main(String[] args) { SpringApplication.run(Platform.class,args); }

    @Bean SecurityFilterChain rules(HttpSecurity http) throws Exception {
        return http.sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(c->c.ignoringRequestMatchers("/api/**"))
            .authorizeHttpRequests(a->a.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll().requestMatchers("/api/forge/**").authenticated()
                                      .requestMatchers("/api/bank/**").permitAll().anyRequest().denyAll())
            .httpBasic(withDefaults()).build();
    }
    @Bean InMemoryUserDetailsManager users() {
        // Local sandbox identities only. No real credentials or client data.
        return new InMemoryUserDetailsManager(
            User.withUsername("alex").password("{noop}demo").roles("DEV").build(),
            User.withUsername("mira").password("{noop}demo").roles("DEV").build());
    }
}

