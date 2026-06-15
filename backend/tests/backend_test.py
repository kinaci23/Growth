"""Backend tests for Growth RPG.

Covers:
- Health & meta endpoints
- User CRUD + validation
- Character endpoint
- Today quests (pool + AI, deterministic)
- Complete quest (XP, area_xp, streak, achievements)
- Duplicate completion rejection
- Weekly summary
- Achievements listing
- 404 handling
"""
import os
import time
import requests
import pytest

BASE_URL = os.environ['EXPO_PUBLIC_BACKEND_URL'].rstrip('/') if os.environ.get('EXPO_PUBLIC_BACKEND_URL') else None
if not BASE_URL:
    # Fallback to frontend/.env style — read directly
    from pathlib import Path
    env_path = Path('/app/frontend/.env')
    for line in env_path.read_text().splitlines():
        if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
            BASE_URL = line.split('=', 1)[1].strip().strip('"').rstrip('/')
            break

API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


@pytest.fixture(scope="session")
def user(s):
    """Create a fresh test user for the session."""
    r = s.post(f"{API}/users", json={
        "name": "TEST_Tester",
        "growth_areas": ["reading", "fitness", "career"],
    })
    assert r.status_code == 200, r.text
    return r.json()


# ----- Health & meta -----

class TestHealth:
    def test_root(self, s):
        r = s.get(f"{API}/")
        assert r.status_code == 200
        j = r.json()
        assert j.get("status") == "ok"

    def test_growth_areas(self, s):
        r = s.get(f"{API}/meta/growth-areas")
        assert r.status_code == 200
        areas = r.json()["areas"]
        assert len(areas) == 6
        ids = {a["id"] for a in areas}
        assert ids == {
            "software_development", "reading", "language_learning",
            "fitness", "career", "social_skills",
        }
        # Turkish labels present
        for a in areas:
            assert a["label"] and isinstance(a["label"], str)


# ----- User CRUD -----

class TestUserCRUD:
    def test_create_user_ok(self, user):
        assert user["id"]
        assert user["name"] == "TEST_Tester"
        assert user["growth_areas"] == ["reading", "fitness", "career"]
        assert user["level"] == 1
        assert user["streak"] == 0
        assert user["total_xp"] == 0
        assert user["area_xp"] == {"reading": 0, "fitness": 0, "career": 0}

    def test_create_user_empty_areas_rejected(self, s):
        r = s.post(f"{API}/users", json={"name": "TEST_x", "growth_areas": []})
        assert r.status_code == 400

    def test_create_user_too_many_areas_rejected(self, s):
        r = s.post(f"{API}/users", json={
            "name": "TEST_x",
            "growth_areas": ["reading", "fitness", "career", "social_skills"],
        })
        assert r.status_code == 400

    def test_create_user_empty_name_rejected(self, s):
        r = s.post(f"{API}/users", json={"name": "  ", "growth_areas": ["reading"]})
        assert r.status_code == 400

    def test_get_user(self, s, user):
        r = s.get(f"{API}/users/{user['id']}")
        assert r.status_code == 200
        j = r.json()
        assert j["id"] == user["id"]
        assert j["name"] == "TEST_Tester"

    def test_get_user_404(self, s):
        r = s.get(f"{API}/users/nonexistent-id")
        assert r.status_code == 404

    def test_patch_user_name(self, s, user):
        r = s.patch(f"{API}/users/{user['id']}", json={"name": "TEST_Renamed"})
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Renamed"
        # restore
        s.patch(f"{API}/users/{user['id']}", json={"name": "TEST_Tester"})

    def test_patch_user_areas(self, s, user):
        r = s.patch(f"{API}/users/{user['id']}", json={
            "growth_areas": ["reading", "fitness"]
        })
        assert r.status_code == 200
        assert r.json()["growth_areas"] == ["reading", "fitness"]
        # restore
        s.patch(f"{API}/users/{user['id']}", json={
            "growth_areas": ["reading", "fitness", "career"]
        })


# ----- Character -----

class TestCharacter:
    def test_character_shape(self, s, user):
        r = s.get(f"{API}/users/{user['id']}/character")
        assert r.status_code == 200
        j = r.json()
        for key in ["stages", "dominant_area", "dominant_stage", "level", "xp_in_level", "xp_for_next_level"]:
            assert key in j
        assert j["level"] >= 1
        assert j["xp_for_next_level"] == 100
        assert j["dominant_area"] in user["growth_areas"]


# ----- Quests -----

class TestQuests:
    def test_today_quests_shape(self, s, user):
        r = s.get(f"{API}/users/{user['id']}/quests/today")
        assert r.status_code == 200
        j = r.json()
        assert "date" in j
        quests = j["quests"]
        assert len(quests) == 3, f"expected 3 quests got {len(quests)}: {quests}"
        ai_quests = [q for q in quests if q["is_ai"]]
        pool_quests = [q for q in quests if not q["is_ai"]]
        assert len(ai_quests) == 1
        assert len(pool_quests) == 2
        assert ai_quests[0]["xp"] == 30
        for p in pool_quests:
            assert p["xp"] == 15
        for q in quests:
            assert q["id"] and q["title"] and q["area"]

    def test_today_quests_deterministic(self, s, user):
        a = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        b = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        a_ids = sorted(q["id"] for q in a)
        b_ids = sorted(q["id"] for q in b)
        assert a_ids == b_ids
        a_titles = {q["id"]: q["title"] for q in a}
        b_titles = {q["id"]: q["title"] for q in b}
        assert a_titles == b_titles

    def test_ai_quest_not_fallback(self, s, user):
        """AI quest title should be generated by Claude, not the fallback string."""
        time.sleep(1.5)  # give AI gen time on first call
        quests = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        ai = [q for q in quests if q["is_ai"]][0]
        fallback_marker = "Bu hafta özel:"
        assert ai["title"], "AI quest title is empty"
        # Soft check: if fallback prefix detected, mark for visibility but allow if EMERGENT_LLM_KEY missing
        if ai["title"].startswith(fallback_marker):
            pytest.fail(f"AI quest appears to be fallback string: {ai['title']!r}")


# ----- Complete quest -----

class TestComplete:
    def test_complete_pool_quest(self, s, user):
        quests = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        pool = [q for q in quests if not q["is_ai"] and not q["completed"]][0]
        before = s.get(f"{API}/users/{user['id']}").json()
        r = s.post(f"{API}/users/{user['id']}/quests/complete", json={"quest_id": pool["id"]})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["xp_gained"] == 15
        assert j["user"]["total_xp"] == before["total_xp"] + 15
        # area_xp updated
        assert j["user"]["area_xp"][pool["area"]] >= 15
        # streak should be 1 on first completion
        assert j["user"]["streak"] >= 1
        assert j["user"]["last_active_date"]

    def test_duplicate_completion_rejected(self, s, user):
        quests = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        completed = next((q for q in quests if q["completed"]), None)
        assert completed is not None, "Need a previously completed quest"
        r = s.post(f"{API}/users/{user['id']}/quests/complete", json={"quest_id": completed["id"]})
        assert r.status_code == 400

    def test_unknown_quest_id_rejected(self, s, user):
        r = s.post(f"{API}/users/{user['id']}/quests/complete", json={"quest_id": "fake_id"})
        assert r.status_code == 404

    def test_complete_ai_quest_and_achievement(self, s, user):
        quests = s.get(f"{API}/users/{user['id']}/quests/today").json()["quests"]
        ai = [q for q in quests if q["is_ai"]][0]
        if ai["completed"]:
            pytest.skip("AI quest already completed")
        r = s.post(f"{API}/users/{user['id']}/quests/complete", json={"quest_id": ai["id"]})
        assert r.status_code == 200
        j = r.json()
        assert j["xp_gained"] == 30
        # Achievements: first_step should have unlocked by now; ai_quest now
        unlocked = j["user"]["achievements_unlocked"]
        assert "first_step" in unlocked
        assert "ai_quest" in unlocked

    def test_streak_same_day_stays_one(self, s, user):
        u = s.get(f"{API}/users/{user['id']}").json()
        # streak should be exactly 1 since all completions are today
        assert u["streak"] == 1


# ----- Weekly summary -----

class TestWeekly:
    def test_weekly_summary(self, s, user):
        r = s.get(f"{API}/users/{user['id']}/weekly-summary")
        assert r.status_code == 200
        j = r.json()
        assert j["quests_completed"] >= 1
        assert j["xp_gained"] >= 15
        assert len(j["daily"]) == 7
        assert isinstance(j["by_area"], list)
        # at least one by_area entry
        assert len(j["by_area"]) >= 1


# ----- Achievements listing -----

class TestAchievements:
    def test_achievements_list(self, s, user):
        r = s.get(f"{API}/users/{user['id']}/achievements")
        assert r.status_code == 200
        a = r.json()["achievements"]
        assert len(a) == 8
        ids = {x["id"] for x in a}
        assert {"first_step", "streak_3", "streak_7", "streak_30",
                "level_5", "level_10", "all_rounder", "ai_quest"}.issubset(ids)
        first = next(x for x in a if x["id"] == "first_step")
        assert first["unlocked"] is True


# ----- 404 handling for nested routes -----

class TestNotFound:
    def test_character_404(self, s):
        r = s.get(f"{API}/users/nope/character")
        assert r.status_code == 404

    def test_quests_today_404(self, s):
        r = s.get(f"{API}/users/nope/quests/today")
        assert r.status_code == 404

    def test_weekly_404(self, s):
        r = s.get(f"{API}/users/nope/weekly-summary")
        assert r.status_code == 404

    def test_achievements_404(self, s):
        r = s.get(f"{API}/users/nope/achievements")
        assert r.status_code == 404


# ----- Cleanup (best effort) -----

def teardown_module(module):
    """Best-effort cleanup of TEST_ prefixed users via Mongo direct."""
    try:
        from pymongo import MongoClient
        from pathlib import Path
        env = {}
        for line in Path('/app/backend/.env').read_text().splitlines():
            if '=' in line and not line.startswith('#'):
                k, v = line.split('=', 1)
                env[k.strip()] = v.strip().strip('"')
        cli = MongoClient(env['MONGO_URL'])
        db = cli[env['DB_NAME']]
        res = db.users.delete_many({"name": {"$regex": "^TEST_"}})
        print(f"Cleaned up {res.deleted_count} test users")
        # also clean their ai_quests
        cli.close()
    except Exception as e:
        print(f"Cleanup failed: {e}")
