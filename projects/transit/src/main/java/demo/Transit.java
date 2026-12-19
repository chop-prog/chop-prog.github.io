package demo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@SpringBootApplication
@RestController
public class Transit {
    public static void main(String[] args) {
        SpringApplication.run(Transit.class, args);
    }

    private final JdbcTemplate db;
    public Transit(JdbcTemplate db) { this.db = db; }

    enum Stage { NEW, PICKED_UP, IN_TRANSIT, DELIVERED }
    record Scan(@NotBlank @Pattern(regexp="[A-Z0-9-]{1,40}") String tracking,
                @Min(1) @Max(3) int revision, @NotNull Stage stage) {}
    record State(int revision, Stage stage, int buffered) {}
    record Receipt(String outcome, State state) {}

    @GetMapping("/shipments/{id}")
    @Transactional(readOnly=true)
    public State state(@PathVariable String id) {
        return db.query("""
            SELECT revision, stage,
              (SELECT COUNT(*) FROM journal j WHERE j.tracking=s.tracking
               AND j.revision>s.revision) AS buffered
            FROM shipment s WHERE tracking=?
            """, (rs,n) -> new State(rs.getInt(1), Stage.valueOf(rs.getString(2)),
                rs.getInt(3)), id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    @PostMapping("/scans")
    @Transactional
    public Receipt accept(@Valid @RequestBody Scan scan) {
        String id = scan.tracking();
        db.update("MERGE INTO shipment(tracking) KEY(tracking) VALUES (?)", id);
        int current = db.queryForObject(
            "SELECT revision FROM shipment WHERE tracking=? FOR UPDATE", Integer.class, id);
        var previous = db.queryForList(
            "SELECT stage FROM journal WHERE tracking=? AND revision=?",
            String.class, id, scan.revision());
        if (!previous.isEmpty()) {
            if (!previous.getFirst().equals(scan.stage().name()))
                throw new ResponseStatusException(CONFLICT, "Revision already used");
            return new Receipt("duplicate", state(id));
        }
        if (scan.stage().ordinal() != scan.revision())
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY, "Invalid stage");
        db.update("INSERT INTO journal VALUES (?,?,?)", id, scan.revision(), scan.stage().name());
        // Advance only through a contiguous prefix of the journal.
        for (int next : db.queryForList(
                "SELECT revision FROM journal WHERE tracking=? AND revision>? ORDER BY revision",
                Integer.class, id, current)) {
            if (next != current+1) break;
            current = next;
        }
        db.update("UPDATE shipment SET revision=?,stage=? WHERE tracking=?",
            current, Stage.values()[current].name(), id);
        return new Receipt(current >= scan.revision() ? "applied" : "buffered", state(id));
    }
}
