"""Tests for STAGE-UP CELEBRATION and EXPANDED QUEST POOL features.

These tests seed area_xp directly via pymongo to deterministically trigger
stage boundary crossings.
"""
import os
import sys
from pathlib import Path

import pytest
import requests
from pymongo import MongoClient

# Make backend importable so we can inspect QUEST_POOL & STAGE_DESCRIPTIONS
sys.path.insert(0, str(Path('/app/backend').resolve()))

# ---- BASE_URL resolution ----
BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    for line in Path('/app/frontend/.env').read_text().splitlines():
        if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
            BASE_URL = line.split('=', 1)[1].strip().strip('"')
            break
BASE_URL = BASE_URL.rstrip('/')
API = f"{BASE_URL}/api"


# ---- Mongo helpers ----

def _env():
    env = {}
    for line in Path('/app/backend/.env').read_text().splitlines():
        if '=' in line and not line.startswith('#'):
            k, v = line.split('=', 1)
            env[k.strip()] = v.strip().strip('"')
    return env


@pytest.fixture(scope="module")
def mongo():
    e = _env()
    cli = MongoClient(e['MONGO_URL'])
    db = cli[e['DB_NAME']]
    yield db
    # cleanup all TEST_STAGE_ users
    db.users.delete_many({"name": {"$regex": "^TEST_STAGE_"}})
    cli.close()


@pytest.fixture
def sess():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _mk_user(sess, name, areas):
    r = sess.post(f"{API}/users", json={"name": name, "growth_areas": areas})
    assert r.status_code == 200, r.text
    return r.json()


def _set_area_xp(mongo, user_id, area, xp):
    mongo.users.update_one({"id": user_id}, {"$set": {f"area_xp.{area}": xp}})


def _pool_quest_for(sess, user_id, area):
    quests = sess.get(f"{API}/users/{user_id}/quests/today").json()["quests"]
    cand = [q for q in quests if q["area"] == area and not q["is_ai"] and not q["completed"]]
    assert cand, f"No pool quest found for area={area} in {[(q['area'], q['is_ai']) for q in quests]}"
    return cand[0]


# ---- Tests: stage_up returned correctly ----

class TestStageUpBoundaryCrossed:
    def test_fitness_75_to_90_triggers_stage_2(self, sess, mongo):
        u = _mk_user(sess, "TEST_STAGE_fit75", ["fitness"])
        _set_area_xp(mongo, u["id"], "fitness", 75)
        q = _pool_quest_for(sess, u["id"], "fitness")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        assert r.status_code == 200, r.text
        j = r.json()
        su = j["stage_up"]
        assert su is not None, "Expected stage_up object"
        assert su["area"] == "fitness"
        assert su["area_label"] == "Fitness"
        assert su["new_stage"] == 2
        assert su["description"] == "Isınma aşaması"

    def test_reading_75_to_90_turkish_description(self, sess, mongo):
        u = _mk_user(sess, "TEST_STAGE_read75", ["reading"])
        _set_area_xp(mongo, u["id"], "reading", 75)
        q = _pool_quest_for(sess, u["id"], "reading")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        assert r.status_code == 200
        su = r.json()["stage_up"]
        assert su is not None
        assert su["new_stage"] == 2
        assert su["description"] == "İlk kitabıyla tanışan"
        assert su["area_label"] == "Okuma"

    def test_stage_3_at_155_to_170(self, sess, mongo):
        u = _mk_user(sess, "TEST_STAGE_fit155", ["fitness"])
        _set_area_xp(mongo, u["id"], "fitness", 155)
        q = _pool_quest_for(sess, u["id"], "fitness")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        su = r.json()["stage_up"]
        assert su is not None and su["new_stage"] == 3
        assert su["description"] == "Düzenli sporcu"


class TestStageUpNoBoundary:
    def test_low_xp_no_stage_up(self, sess, mongo):
        u = _mk_user(sess, "TEST_STAGE_low", ["career"])
        _set_area_xp(mongo, u["id"], "career", 10)
        q = _pool_quest_for(sess, u["id"], "career")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        assert r.status_code == 200
        assert r.json()["stage_up"] is None

    def test_mid_band_no_stage_up(self, sess, mongo):
        # 90 -> 105, both stage 2 (90//80+1=2, 105//80+1=2)
        u = _mk_user(sess, "TEST_STAGE_mid", ["career"])
        _set_area_xp(mongo, u["id"], "career", 90)
        q = _pool_quest_for(sess, u["id"], "career")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        assert r.json()["stage_up"] is None


class TestStageUpMaxCap:
    def test_max_stage_5_never_emits_stage_up(self, sess, mongo):
        # 320 -> 335; calc_stage(320)=min(5, 320//80+1)=min(5,5)=5; same after
        u = _mk_user(sess, "TEST_STAGE_max", ["social_skills"])
        _set_area_xp(mongo, u["id"], "social_skills", 320)
        q = _pool_quest_for(sess, u["id"], "social_skills")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        assert r.status_code == 200
        assert r.json()["stage_up"] is None, "Stage already at max 5 — should not emit"

    def test_jump_into_stage_5_emits_once(self, sess, mongo):
        # 315 -> 330: stage 4 -> stage 5
        u = _mk_user(sess, "TEST_STAGE_into5", ["social_skills"])
        _set_area_xp(mongo, u["id"], "social_skills", 315)
        q = _pool_quest_for(sess, u["id"], "social_skills")
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": q["id"]})
        su = r.json()["stage_up"]
        assert su is not None
        assert su["new_stage"] == 5
        assert su["description"] == "Sahnenin yıldızı"


# ---- Tests: expanded QUEST_POOL ----

class TestQuestPoolExpanded:
    def test_pool_size_per_area_at_least_30(self):
        import server  # type: ignore
        for area, pool in server.QUEST_POOL.items():
            assert len(pool) >= 30, f"{area} pool has only {len(pool)} (need >= 30)"

    def test_pool_titles_unique(self):
        import server  # type: ignore
        for area, pool in server.QUEST_POOL.items():
            assert len(set(pool)) == len(pool), f"{area} has duplicates"

    def test_today_quests_vary_across_users(self, sess):
        """Create 10 synthetic users (single fitness area) — daily-picked titles
        should show meaningful variety from the expanded pool."""
        titles = set()
        ids_to_clean = []
        for i in range(10):
            u = _mk_user(sess, f"TEST_STAGE_div_{i}", ["fitness"])
            ids_to_clean.append(u["id"])
            qs = sess.get(f"{API}/users/{u['id']}/quests/today").json()["quests"]
            for q in qs:
                if q["area"] == "fitness" and not q["is_ai"]:
                    titles.add(q["title"])
        # With pool size 32 and 10 different seeds we expect > 5 distinct titles
        assert len(titles) >= 5, f"Low variety: {titles}"


# ---- Regression: existing endpoints still work ----

class TestRegression:
    def test_meta_growth_areas(self, sess):
        r = sess.get(f"{API}/meta/growth-areas")
        assert r.status_code == 200
        assert len(r.json()["areas"]) == 6

    def test_user_create_get(self, sess):
        u = _mk_user(sess, "TEST_STAGE_reg", ["reading"])
        r = sess.get(f"{API}/users/{u['id']}")
        assert r.status_code == 200 and r.json()["id"] == u["id"]

    def test_today_and_complete_no_seed(self, sess):
        u = _mk_user(sess, "TEST_STAGE_norm", ["fitness"])
        qs = sess.get(f"{API}/users/{u['id']}/quests/today").json()["quests"]
        pool = [q for q in qs if not q["is_ai"]][0]
        r = sess.post(f"{API}/users/{u['id']}/quests/complete", json={"quest_id": pool["id"]})
        assert r.status_code == 200
        j = r.json()
        assert j["xp_gained"] == 15
        # area_xp goes 0 -> 15, stage stays 1
        assert j["stage_up"] is None

    def test_weekly_and_achievements(self, sess):
        u = _mk_user(sess, "TEST_STAGE_weekly", ["reading"])
        r = sess.get(f"{API}/users/{u['id']}/weekly-summary")
        assert r.status_code == 200
        assert len(r.json()["daily"]) == 7
        r2 = sess.get(f"{API}/users/{u['id']}/achievements")
        assert r2.status_code == 200
        assert len(r2.json()["achievements"]) == 8
