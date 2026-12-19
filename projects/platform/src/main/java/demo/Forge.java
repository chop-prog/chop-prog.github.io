package demo;

import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/forge")
class Forge {
    final JdbcTemplate db;
    Forge(JdbcTemplate db){this.db=db;}
    record Change(long id,String title,String action){}

    @GetMapping
    public Map<String,Object> board() {
        return Map.of("rows",db.queryForList("select * from reviews order by id desc limit 40"),
            "events",db.queryForList("select review_id,actor,status from review_history order by id desc limit 20"));
    }

    @PostMapping @Transactional
    public Map<String,Object> edit(@RequestBody Change c,Principal user) {
        String actor=user.getName();
        long id=c.id;
        String next;
        if("create".equals(c.action)) {
            if(c.title==null||c.title.isBlank()||c.title.length()>90)
                throw new ResponseStatusException(BAD_REQUEST);
            id=db.queryForObject("insert into reviews(title,author) values(?,?) returning id",
                Long.class,c.title.trim(),actor);
            next="open";
        } else {
            int changed;
            if("approve".equals(c.action)) {
                next="approved";
                changed=db.update("update reviews set status=?,reviewer=? where id=? and author<>? and status='open'",
                    next,actor,id,actor);
            } else if("merge".equals(c.action)) {
                next="merged";
                changed=db.update("update reviews set status=? where id=? and author=? and status='approved'",
                    next,id,actor);
            } else throw new ResponseStatusException(BAD_REQUEST);
            if(changed!=1) throw new ResponseStatusException(CONFLICT);
        }
        db.update("insert into review_history(review_id,actor,status) values(?,?,?)",id,actor,next);
        return board();
    }
}
