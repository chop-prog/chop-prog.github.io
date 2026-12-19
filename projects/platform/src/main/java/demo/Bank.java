package demo;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/bank")
class Bank {
    record Payment(@NotNull UUID id, @Min(1) @Max(2) int sender,
                   @Min(1) @Max(160000) int amount) {}
    private final JdbcTemplate db;
    Bank(JdbcTemplate db) {this.db=db;}

    @GetMapping
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ,readOnly=true)
    public Map<String,Object> snapshot() {
        return Map.of("balances",db.queryForList("select balance from wallets order by id",Long.class),
            "rows",db.queryForList("select id,sender,amount,published from transfers order by created desc limit 20"));
    }

    @PostMapping
    @Transactional
    public Map<String,Object> send(@Valid @RequestBody Payment p) {
        // Always acquire both account locks in the same order, even for reverse transfers.
        db.queryForList("select id from wallets order by id for update");
        int inserted=db.update("insert into transfers(id,sender,amount) values(?,?,?) on conflict do nothing",
            p.id,p.sender,p.amount);
        if(inserted==0) {
            if(db.queryForList("select 1 from transfers where id=? and sender=? and amount=?",
                    p.id,p.sender,p.amount).isEmpty()) throw new ResponseStatusException(CONFLICT);
        } else {
            if(db.update("update wallets set balance=balance-? where id=? and balance>=?",
                    p.amount,p.sender,p.amount)==0) throw new ResponseStatusException(UNPROCESSABLE_ENTITY);
            db.update("update wallets set balance=balance+? where id=?",p.amount,3-p.sender);
        }
        return snapshot();
    }
}
