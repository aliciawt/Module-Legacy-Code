import datetime

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from data.connection import db_cursor
from data.users import User


@dataclass
class Bloom:
    id: int
    sender: str
    content: str
    sent_timestamp: datetime.datetime
    original_bloom_id: Optional[int] = None


def add_bloom(*, sender: User, content: str) -> Bloom:
    hashtags = [word[1:] for word in content.split(" ") if word.startswith("#")]

    now = datetime.datetime.now(tz=datetime.UTC)
    bloom_id = int(now.timestamp() * 1000000)
    with db_cursor() as cur:
        cur.execute(
            "INSERT INTO blooms (id, sender_id, content, send_timestamp) VALUES (%(bloom_id)s, %(sender_id)s, %(content)s, %(timestamp)s)",
            dict(
                bloom_id=bloom_id,
                sender_id=sender.id,
                content=content,
                timestamp=datetime.datetime.now(datetime.UTC),
            ),
        )
        for hashtag in hashtags:
            cur.execute(
                "INSERT INTO hashtags (hashtag, bloom_id) VALUES (%(hashtag)s, %(bloom_id)s)",
                dict(hashtag=hashtag, bloom_id=bloom_id),
            )


def get_blooms_for_user(
    username: str, *, before: Optional[int] = None, limit: Optional[int] = None
) -> List[Bloom]:
    with db_cursor() as cur:
        kwargs = {
            "sender_username": username,
        }
        if before is not None:
            before_clause = "AND send_timestamp < %(before_limit)s"
            kwargs["before_limit"] = before
        else:
            before_clause = ""

        limit_clause = make_limit_clause(limit, kwargs)

        cur.execute(
            f"""SELECT
              blooms.id, users.username, content, send_timestamp, original_bloom_id
            FROM
              blooms INNER JOIN users ON users.id = blooms.sender_id
            WHERE
              username = %(sender_username)s
              {before_clause}
            ORDER BY send_timestamp DESC
            {limit_clause}
            """,
            kwargs,
        )
        rows = cur.fetchall()
        blooms_list = []
        for row in rows:
            bloom_id, sender_username, content, timestamp, original_bloom_id = row
            blooms_list.append(
                Bloom(
                    id=bloom_id,
                    sender=sender_username,
                    content=content,
                    sent_timestamp=timestamp,
                    original_bloom_id=original_bloom_id,
                )
            )
    return blooms_list


def get_bloom(bloom_id: int) -> Optional[Bloom]:
    with db_cursor() as cur:
        cur.execute(
            "SELECT blooms.id, users.username, content, send_timestamp, original_bloom_id FROM blooms INNER JOIN users ON users.id = blooms.sender_id WHERE blooms.id = %s",
            (bloom_id,),
        )
        row = cur.fetchone()
        if row is None:
            return None
        bloom_id, sender_username, content, timestamp, original_bloom_id = row
        return Bloom(
            id=bloom_id,
            sender=sender_username,
            content=content,
            sent_timestamp=timestamp,
            original_bloom_id=original_bloom_id,
        )


def get_blooms_with_hashtag(
    hashtag_without_leading_hash: str, *, limit: int = None
) -> List[Bloom]:
    kwargs = {
        "hashtag_without_leading_hash": hashtag_without_leading_hash,
    }
    limit_clause = make_limit_clause(limit, kwargs)
    with db_cursor() as cur:
        cur.execute(
            f"""SELECT
              blooms.id, users.username, content, send_timestamp, original_bloom_id
            FROM
              blooms INNER JOIN hashtags ON blooms.id = hashtags.bloom_id INNER JOIN users ON blooms.sender_id = users.id
            WHERE
              hashtag = %(hashtag_without_leading_hash)s
            ORDER BY send_timestamp DESC
            {limit_clause}
            """,
            kwargs,
        )
        rows = cur.fetchall()
        blooms_list = []
        for row in rows:
            bloom_id, sender_username, content, timestamp, original_bloom_id = row
            blooms_list.append(
                Bloom(
                    id=bloom_id,
                    sender=sender_username,
                    content=content,
                    sent_timestamp=timestamp,
                    original_bloom_id=original_bloom_id,
                )
            )
    return blooms_list


def make_limit_clause(limit: Optional[int], kwargs: Dict[Any, Any]) -> str:
    if limit is not None:
        limit_clause = "LIMIT %(limit)s"
        kwargs["limit"] = limit
    else:
        limit_clause = ""
    return limit_clause


def add_rebloom(user, bloom_id):
    """Add a rebloom for a user and create a new bloom in their feed"""
    print(f"🔁 add_rebloom called: user={user.username}, bloom_id={bloom_id}")
    import datetime
    with db_cursor() as cur:
        # Get the original bloom
        cur.execute(
            "SELECT id, content, sender_id FROM blooms WHERE id = %s",
            (bloom_id,)
        )
        result = cur.fetchone()
        if not result:
            print("❌ Original bloom not found!")
            return None
        
        original_bloom_id, original_content, original_sender_id = result
        print(f"✅ Original bloom found: id={original_bloom_id}, content={original_content[:30]}...")
        
        # Get the original sender's username
        cur.execute(
            "SELECT username FROM users WHERE id = %s",
            (original_sender_id,)
        )
        original_sender = cur.fetchone()[0]
        print(f"✅ Original sender: {original_sender}")
        
        # Create a new bloom with the original content
        now = datetime.datetime.now(datetime.UTC)
        new_bloom_id = int(now.timestamp() * 1000000)
        print(f"✅ Creating new bloom with id: {new_bloom_id}")
        
        # Insert the new bloom with attribution
        cur.execute(
            "INSERT INTO blooms (id, sender_id, content, send_timestamp, original_bloom_id) VALUES (%s, %s, %s, %s, %s)",
            (new_bloom_id, user.id, original_content, now, original_bloom_id)
        )
        print(f"✅ New bloom inserted successfully!")
        
        # Record the rebloom
        cur.execute(
            "INSERT INTO reblooms (bloom_id, user_id, rebloom_timestamp) VALUES (%s, %s, %s)",
            (bloom_id, user.id, now)
        )
        print(f"✅ Rebloom recorded successfully!")
        
        return new_bloom_id


def has_rebloomed(user, bloom_id):
    """Check if a user has already rebloomed a bloom"""
    with db_cursor() as cur:
        cur.execute(
            "SELECT 1 FROM reblooms WHERE bloom_id = %s AND user_id = %s",
            (bloom_id, user.id)
        )
        exists = cur.fetchone() is not None
        return exists


def get_rebloom_count(bloom_id):
    """Get the number of reblooms for a bloom"""
    with db_cursor() as cur:
        cur.execute(
            "SELECT COUNT(*) FROM reblooms WHERE bloom_id = %s",
            (bloom_id,)
        )
        count = cur.fetchone()[0]
        return count


def get_rebloomers(bloom_id, limit=5):
    """Get users who rebloomed a bloom"""
    with db_cursor() as cur:
        cur.execute("""
            SELECT u.username, r.rebloom_timestamp 
            FROM reblooms r 
            JOIN users u ON r.user_id = u.id 
            WHERE r.bloom_id = %s
            ORDER BY r.rebloom_timestamp DESC
            LIMIT %s
        """, (bloom_id, limit))
        rows = cur.fetchall()
        return [{"username": row[0], "timestamp": row[1]} for row in rows]