from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import random
import hashlib
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, date, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ---------- Constants ----------

GROWTH_AREAS = [
    "software_development",
    "reading",
    "language_learning",
    "fitness",
    "career",
    "social_skills",
]

STAGE_DESCRIPTIONS: Dict[str, List[str]] = {
    "software_development": [
        "Yeni başlayan",
        "Kafein keşfi",
        "Hoodie giyen kodlayıcı",
        "Ciddi geliştirici",
        "Usta mimar",
    ],
    "reading": [
        "Meraklı okur",
        "İlk kitabıyla tanışan",
        "Kitap kurdu",
        "Tutkulu okur",
        "Bilgelik ustası",
    ],
    "language_learning": [
        "Yolculuğa hazırlanan",
        "Haritayı açan",
        "Yola çıkan kaşif",
        "Dünya gezgini",
        "Çok dilli usta",
    ],
    "fitness": [
        "Sahaya çıkan",
        "Isınma aşaması",
        "Düzenli sporcu",
        "Güçlenen vücut",
        "Şampiyon",
    ],
    "career": [
        "Yolun başında",
        "Not alan öğrenen",
        "Şekillenen profesyonel",
        "Tam profesyonel",
        "Lider",
    ],
    "social_skills": [
        "Çekingen başlangıç",
        "Sıcak gülümseme",
        "Arkadaş canlısı",
        "Topluluk lideri",
        "Sahnenin yıldızı",
    ],
}


QUEST_POOL: Dict[str, List[str]] = {
    "software_development": [
        "30 dakika kod yaz",
        "Bir kod problemini çöz (LeetCode/HackerRank)",
        "Yeni bir kütüphane keşfet ve dokümanını incele",
        "Bir teknik blog yazısı oku",
        "Kendi projende küçük bir özellik ekle",
        "Pull request incele veya aç",
        "Bir hata ayıkla ve sebebini not et",
        "15 dakika resmi dokümantasyon oku",
        "Bir tasarım deseni (design pattern) öğren",
        "Git komutlarından birini derinlemesine öğren",
        "Bir algoritma konusunu tekrar et",
        "Eski kodunda 1 fonksiyonu refactor et",
        "Bir veri yapısı sorusu çöz",
        "VS Code/IDE'de yeni bir kısayol öğren",
        "Bir konferans konuşması izle (20 dk)",
        "Stack Overflow'da bir soruyu cevaplamayı dene",
        "Test yazmadığın bir koda unit test ekle",
        "Düzenli ifadelerle (regex) bir görev çöz",
        "Yeni bir CLI aracı keşfet ve dene",
        "Açık kaynak bir projeye issue aç veya yorum yap",
        "API tasarımı üzerine 15 dk düşün/yaz",
        "Performans optimizasyonu için bir konu araştır",
        "Bir veritabanı sorgusu yaz ve optimize et",
        "Yeni bir framework'ün 'hello world' örneğini dene",
        "GitHub'da bir trending repo incele",
        "Clean Code prensiplerinden birini uygula",
        "Bir code review yap (kendine veya başkasına)",
        "Terminal/shell scripting alıştırması yap",
        "Bir docker container çalıştır ve incele",
        "Yeni bir programlama dilinin syntax'ına bak",
        "Frontend veya backend bir konuyu derinleştir",
        "Bir teknik kavramı kendi sözlerinle yaz",
    ],
    "reading": [
        "20 sayfa kitap oku",
        "1 uzun makale oku ve özetle",
        "Okuduğun bir bölümden 3 not çıkar",
        "Yeni bir kelime öğren ve cümlede kullan",
        "Bir kitap incelemesi yaz (kısa)",
        "Sessizce 25 dakika oku",
        "Bir podcast bölümü dinle",
        "Klasik bir eserden bir bölüm oku",
        "Kütüphaneye veya kitapçıya uğra",
        "Bir kitabı yarım bırakmamak için 10 sayfa ekle",
        "Okuma listene yeni bir kitap ekle",
        "Bir şiir oku ve anlamı üzerine düşün",
        "E-kitap okuyucunda 30 dk oku",
        "Bir kısa hikaye oku",
        "Bir biyografiden 1 bölüm oku",
        "Bilim makalesi/popüler bilim oku",
        "Felsefe veya psikoloji kitabından 10 sayfa",
        "Bir gazete/dergi yazısını detaylıca oku",
        "Okuduklarından alıntı defterine 1 alıntı ekle",
        "Bir kitap kulübü tartışmasına katıl/oku",
        "Goodreads veya benzeri platformda inceleme yaz",
        "Hızlı okuma tekniği uygula (10 dk)",
        "Sesli kitap dinle (30 dk)",
        "Yabancı dilde bir paragraf oku",
        "Bir denemenin (essay) tamamını oku",
        "Kitap özetleyici uygulamadan 1 özet oku",
        "Çocukluk kitabını tekrar oku (nostalji + öğrenme)",
        "Tarih veya kültür kitabından bir bölüm",
        "Sevdiğin bir yazarın röportajını oku",
        "Bir kitabın önsözünü dikkatle oku",
        "Notlar alarak okuma seansı yap (active reading)",
        "Bir konuyu 3 farklı kaynaktan oku",
    ],
    "language_learning": [
        "10 yeni kelime öğren",
        "15 dakika dinleme pratiği yap",
        "Hedef dilde bir video izle (alt yazısız dene)",
        "5 cümle yazıp sesli oku",
        "Bir konuşma pratiği yap (HelloTalk/Tandem)",
        "Bir şarkıyı hedef dilde dinle ve sözlerini incele",
        "Gramer konusu tekrarı yap",
        "Dil uygulamasında günlük dersi tamamla",
        "Bir podcast'i hedef dilde dinle (15 dk)",
        "Anki/flashcard ile 20 kart tekrar et",
        "Hedef dilde bir günlük cümlesi yaz",
        "Bir dil değişim partneriyle mesajlaş",
        "Hedef dilde bir reklam/menü incele",
        "Yeni kelimeleri içeren 3 cümle kur",
        "Hedef dildeki bir filmden 1 sahne izle",
        "Aksan/telaffuz alıştırması yap (5 dk)",
        "Sözlükten 5 deyim öğren",
        "Hedef dilde sosyal medya paylaşımları oku",
        "Bir TED talk'u hedef dilde izle",
        "Hedef dilde kendine sesli sun (1 dk)",
        "Yabancı dilde bir kitap kapağı oku",
        "Dilbilgisi kuralını örneklerle yaz",
        "Bir YouTube kanalı aboneliği yenile (hedef dilde)",
        "Hedef dilde rüya/gün özeti yaz (3 cümle)",
        "Online quiz/test çöz",
        "Hedef dilde 1 e-posta taslağı hazırla",
        "Yeni öğrendiklerinden mini hikaye yaz",
        "Bir konuda 5 dakika monolog dene",
        "Aynı kelimeyi farklı bağlamlarda kullan",
        "Hedef dilde alışveriş listesi yaz",
        "Bir şarkı sözünü ezberle",
        "Çeviri yapmadan düşünmeye 5 dk çalış",
    ],
    "fitness": [
        "20 dakika yürüyüş yap",
        "10 dakika esneme/yoga yap",
        "30 şınav veya 50 squat yap",
        "Bir spor seansı tamamla",
        "2 litre su iç",
        "Merdiven kullan (asansör yerine)",
        "5 dakika nefes egzersizi yap",
        "Akşam 30 dakika hafif egzersiz",
        "10.000 adım hedefine ulaş",
        "Plank (1 dk x 3 set) yap",
        "Çekirdek (core) antrenmanı yap",
        "Bisiklete bin (en az 20 dk)",
        "Koşuya çık (en az 15 dk)",
        "Yoga akışı tamamla (15 dk)",
        "HIIT antrenman seansı (15 dk)",
        "Ağırlık antrenmanı yap",
        "Yüzme (varsa havuza git)",
        "Esnek ol: 10 dk full body stretching",
        "Sabah jimnastiği (10 dk)",
        "Doğa yürüyüşü yap (parkta yürü)",
        "Diziyi ayakta/dans ederek izle",
        "Egzersiz videosu takip et (15 dk)",
        "Yatak yapma + temizlik (aktif kalori)",
        "Foam roller ile kas gevşetme",
        "Burpees: 3 set x 10 tekrar",
        "Dağ tırmanışı (mountain climbers) 3 set",
        "Yemek öncesi 10 dk yürüyüş",
        "Spor kıyafetlerini hazırla (mental hazırlık)",
        "Vücut tartısı veya ölçüm al + not et",
        "Şekersiz/sağlıklı bir öğün tüket",
        "Erken yatma hedefiyle uyku düzenine odaklan",
        "Telefonsuz 30 dk hareket et",
    ],
    "career": [
        "LinkedIn profilini güncelle",
        "Bir networking mesajı gönder",
        "Kendi alanında 1 makale oku",
        "Kariyer hedeflerini gözden geçir",
        "Bir mentora ulaş veya teşekkür et",
        "CV'yi gözden geçir",
        "Bir iş başvurusu hazırla veya araştır",
        "Yeni bir beceri için 20 dk ayır",
        "Bir kariyer kitabından 10 sayfa oku",
        "Maaş/kariyer araştırması yap",
        "Bir sektör trendi araştır",
        "Online bir kursta 1 ders tamamla",
        "Sertifika programı araştır",
        "Networking için 1 etkinlik araştır",
        "Eski meslektaşla iletişim kur",
        "Portfolyo/web sitesi güncelle",
        "LinkedIn'de 3 gönderiyi beğen/yorum yap",
        "Mülakat sorularına 3 yanıt hazırla",
        "Kariyer SWOT analizi yap",
        "Bir mentora randevu iste",
        "İş ilanlarını incele ve gereksinimleri analiz et",
        "Kariyer hedefin için 30/60/90 günlük plan yaz",
        "Profesyonel bir podcast dinle (30 dk)",
        "Verimlilik tekniği öğren (Pomodoro vb.)",
        "Yumuşak beceri (soft skill) çalış",
        "Topluluk önünde konuşma alıştırması yap",
        "Bir e-posta taslağını profesyonelleştir",
        "Kişisel marka cümlesini netleştir (elevator pitch)",
        "Email imzanı güncelle",
        "Bir referansa teşekkür mesajı gönder",
        "Liderlik tarzı üzerine 15 dk düşün",
        "Yapay zeka destekli kariyer aracı dene",
    ],
    "social_skills": [
        "Bir arkadaşına mesaj at",
        "Tanımadığın biriyle kısa bir sohbet et",
        "Bir aile üyesine zaman ayır",
        "Bir teşekkür mesajı gönder",
        "Sosyal bir etkinliğe katıl/planla",
        "Aktif dinleme egzersizi yap",
        "Birine içtenlikle iltifat et",
        "Yeni biriyle tanış",
        "Eski bir arkadaşı ara (5 dk)",
        "Birine yardım teklif et",
        "Birinin başarısını kutla (mesaj/yorum)",
        "Sevdiklerine 'nasılsın?' sorusu sor",
        "Sosyal medyada anlamlı bir paylaşım yap",
        "Bir buluşma organize et (kahve)",
        "Doğum günü/önemli günleri hatırla",
        "Birinin hikayesini sonuna kadar dinle",
        "Empati kuracağın 1 olay üzerine düşün",
        "Komşuna selam ver / kısa sohbet",
        "Aile sofrasında telefon kullanma",
        "Bir grup sohbetinde aktif ol",
        "Birine teşekkür et (gözüne bakarak)",
        "Yeni biriyle ortak ilgi alanı keşfet",
        "Birine içeren bir soru sor (açık uçlu)",
        "Vücut dilini gözlemle (gün boyu)",
        "Bir hobi grubu/etkinliğe kayıt ol",
        "Toplulukta gönüllü olmayı araştır",
        "Sınır koyma alıştırması yap (gerekirse hayır de)",
        "Bir tartışmayı sakin bitir",
        "Komik bir anı paylaş",
        "Birini akşam yemeğine davet et",
        "Bir öğretmenine/mentörüne hatırlatıcı mesaj",
        "Sosyal kaygı tetikleyicisini not et + düşün",
    ],
}

AREA_LABEL = {
    "software_development": "Yazılım",
    "reading": "Okuma",
    "language_learning": "Dil Öğrenme",
    "fitness": "Fitness",
    "career": "Kariyer",
    "social_skills": "Sosyal Beceriler",
}

QUEST_XP = 15
AI_QUEST_XP = 30

ACHIEVEMENTS = [
    {"id": "first_step", "title": "İlk Adım", "description": "İlk görevini tamamla", "icon": "footsteps"},
    {"id": "streak_3", "title": "3 Gün Seri", "description": "3 gün üst üste görev tamamla", "icon": "flame"},
    {"id": "streak_7", "title": "Haftalık Kahraman", "description": "7 gün üst üste görev tamamla", "icon": "flame"},
    {"id": "streak_30", "title": "Aylık Efsane", "description": "30 gün üst üste görev tamamla", "icon": "trophy"},
    {"id": "level_5", "title": "Seviye 5", "description": "Karakterini 5. seviyeye çıkar", "icon": "star"},
    {"id": "level_10", "title": "Seviye 10", "description": "Karakterini 10. seviyeye çıkar", "icon": "star"},
    {"id": "all_rounder", "title": "Çok Yönlü", "description": "3 farklı alanda ilerleme kaydet", "icon": "ribbon"},
    {"id": "ai_quest", "title": "Özel Görev", "description": "İlk haftalık özel görevi tamamla", "icon": "sparkles"},
]

# ---------- Models ----------

class UserCreate(BaseModel):
    name: str
    growth_areas: List[str]

class UserUpdate(BaseModel):
    name: Optional[str] = None
    growth_areas: Optional[List[str]] = None

class User(BaseModel):
    id: str
    name: str
    growth_areas: List[str]
    total_xp: int
    level: int
    streak: int
    last_active_date: Optional[str]
    area_xp: Dict[str, int]
    achievements_unlocked: List[str]
    created_at: str

class Quest(BaseModel):
    id: str
    area: str
    area_label: str
    title: str
    xp: int
    is_ai: bool
    completed: bool

class CompleteQuestRequest(BaseModel):
    quest_id: str

class CompleteQuestResponse(BaseModel):
    user: User
    xp_gained: int
    new_achievements: List[str]
    leveled_up: bool
    stage_up: Optional[Dict] = None  # {"area": str, "area_label": str, "new_stage": int, "description": str}

# ---------- Helpers ----------

def today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")

def week_start_str() -> str:
    d = datetime.now(timezone.utc).date()
    monday = d - timedelta(days=d.weekday())
    return monday.strftime("%Y-%m-%d")

def calc_level(total_xp: int) -> int:
    return total_xp // 100 + 1

def calc_stage(area_xp: int) -> int:
    return min(5, area_xp // 80 + 1)

def char_stages(user: dict) -> Dict[str, int]:
    return {a: calc_stage(user.get("area_xp", {}).get(a, 0)) for a in user.get("growth_areas", [])}

def user_response(doc: dict) -> User:
    return User(
        id=doc["id"],
        name=doc["name"],
        growth_areas=doc["growth_areas"],
        total_xp=doc["total_xp"],
        level=calc_level(doc["total_xp"]),
        streak=doc["streak"],
        last_active_date=doc.get("last_active_date"),
        area_xp=doc.get("area_xp", {}),
        achievements_unlocked=doc.get("achievements_unlocked", []),
        created_at=doc["created_at"],
    )

def make_quest_id(date_str: str, area: str, idx: int) -> str:
    return f"{date_str}_{area}_{idx}"

def make_ai_quest_id(week: str) -> str:
    return f"ai_{week}"

def pick_daily_pool_quests(user_id: str, date_str: str, areas: List[str]) -> List[Dict]:
    """Deterministic per (user, date). Pick 2 quests from pool, rotating across areas."""
    seed = int(hashlib.sha256(f"{user_id}_{date_str}".encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    quests = []
    # rotate areas
    shuffled_areas = areas[:]
    rng.shuffle(shuffled_areas)
    for i, area in enumerate(shuffled_areas[:2]):
        pool = QUEST_POOL[area]
        title = rng.choice(pool)
        quests.append({
            "id": make_quest_id(date_str, area, i),
            "area": area,
            "area_label": AREA_LABEL[area],
            "title": title,
            "xp": QUEST_XP,
            "is_ai": False,
        })
    return quests

async def get_or_create_ai_quest(user: dict) -> Optional[Dict]:
    week = week_start_str()
    existing = await db.ai_quests.find_one({"user_id": user["id"], "week_start": week}, {"_id": 0})
    if existing:
        return {
            "id": existing["quest_id"],
            "area": existing["area"],
            "area_label": AREA_LABEL.get(existing["area"], existing["area"]),
            "title": existing["title"],
            "xp": AI_QUEST_XP,
            "is_ai": True,
        }

    # generate via Claude
    area = random.choice(user["growth_areas"]) if user["growth_areas"] else "reading"
    title = await generate_ai_quest_title(user["name"], area, user.get("level", 1))
    quest_id = make_ai_quest_id(week)
    doc = {
        "user_id": user["id"],
        "week_start": week,
        "quest_id": quest_id,
        "area": area,
        "title": title,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.ai_quests.insert_one(doc)
    return {
        "id": quest_id,
        "area": area,
        "area_label": AREA_LABEL.get(area, area),
        "title": title,
        "xp": AI_QUEST_XP,
        "is_ai": True,
    }

async def generate_ai_quest_title(name: str, area: str, level: int) -> str:
    fallback_title = f"Bu hafta özel: {AREA_LABEL.get(area, area)} alanında küçük bir meydan okuma yap"
    if not EMERGENT_LLM_KEY:
        return fallback_title
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"weekly_quest_{name}_{area}",
            system_message=(
                "Sen kişisel gelişim uygulaması için Türkçe haftalık özel görevler tasarlayan bir oyun tasarımcısısın. "
                "Cevabın SADECE tek bir cümlelik, somut, gerçekçi ve cesaret verici bir görev olmalı. "
                "Maksimum 80 karakter. Emoji veya tırnak işareti kullanma. Direkt görev cümlesini yaz."
            ),
        ).with_model("anthropic", "claude-sonnet-4-6")
        msg = UserMessage(
            text=(
                f"Kullanıcı adı: {name}. Seviye: {level}. Alan: {AREA_LABEL.get(area, area)}. "
                "Bu hafta için özel, ilham verici tek bir görev cümlesi üret."
            )
        )
        text = await chat.send_message(msg)
        title = (text or "").strip().strip('"').strip("'")
        if not title:
            return fallback_title
        # safety: clip length
        return title[:120]
    except Exception as e:
        logging.exception("AI quest generation failed: %s", e)
        return fallback_title

def update_streak(user: dict) -> dict:
    """Update streak based on last_active_date vs today."""
    today = today_str()
    last = user.get("last_active_date")
    if last == today:
        return user
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).strftime("%Y-%m-%d")
    if last == yesterday:
        user["streak"] = user.get("streak", 0) + 1
    else:
        user["streak"] = 1
    user["last_active_date"] = today
    return user

def check_achievements(user: dict) -> List[str]:
    unlocked = set(user.get("achievements_unlocked", []))
    new = []
    completed_total = user.get("total_completed", 0)
    if completed_total >= 1 and "first_step" not in unlocked:
        new.append("first_step")
    if user["streak"] >= 3 and "streak_3" not in unlocked:
        new.append("streak_3")
    if user["streak"] >= 7 and "streak_7" not in unlocked:
        new.append("streak_7")
    if user["streak"] >= 30 and "streak_30" not in unlocked:
        new.append("streak_30")
    lvl = calc_level(user["total_xp"])
    if lvl >= 5 and "level_5" not in unlocked:
        new.append("level_5")
    if lvl >= 10 and "level_10" not in unlocked:
        new.append("level_10")
    areas_with_progress = sum(1 for v in user.get("area_xp", {}).values() if v > 0)
    if areas_with_progress >= 3 and "all_rounder" not in unlocked:
        new.append("all_rounder")
    if user.get("ai_quest_completed") and "ai_quest" not in unlocked:
        new.append("ai_quest")
    return new

# ---------- Routes ----------

@api_router.get("/")
async def root():
    return {"message": "Growth RPG API", "status": "ok"}

@api_router.post("/users", response_model=User)
async def create_user(input: UserCreate):
    name = input.name.strip()
    if not name:
        raise HTTPException(400, "İsim gerekli")
    areas = [a for a in input.growth_areas if a in GROWTH_AREAS]
    if not areas:
        raise HTTPException(400, "En az bir gelişim alanı seçmelisin")
    if len(areas) > 3:
        raise HTTPException(400, "En fazla 3 alan seçebilirsin")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "name": name,
        "growth_areas": areas,
        "total_xp": 0,
        "streak": 0,
        "last_active_date": None,
        "area_xp": {a: 0 for a in areas},
        "achievements_unlocked": [],
        "total_completed": 0,
        "ai_quest_completed": False,
        "weekly_completed": [],  # list of {date, area, xp}
        "completed_quest_ids": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    return user_response(doc)

@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    return user_response(doc)

@api_router.patch("/users/{user_id}", response_model=User)
async def update_user(user_id: str, input: UserUpdate):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    updates: Dict = {}
    if input.name is not None:
        n = input.name.strip()
        if n:
            updates["name"] = n
    if input.growth_areas is not None:
        areas = [a for a in input.growth_areas if a in GROWTH_AREAS]
        if not areas or len(areas) > 3:
            raise HTTPException(400, "1-3 alan seçmelisin")
        updates["growth_areas"] = areas
        # ensure area_xp keys exist
        area_xp = doc.get("area_xp", {})
        for a in areas:
            area_xp.setdefault(a, 0)
        updates["area_xp"] = area_xp
    if updates:
        await db.users.update_one({"id": user_id}, {"$set": updates})
        doc.update(updates)
    return user_response(doc)

@api_router.get("/users/{user_id}/character")
async def get_character(user_id: str):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    stages = char_stages(doc)
    # dominant area = max area_xp
    area_xp = doc.get("area_xp", {})
    dominant = max(area_xp, key=lambda k: area_xp.get(k, 0)) if area_xp else None
    if dominant and area_xp.get(dominant, 0) == 0:
        dominant = doc["growth_areas"][0] if doc["growth_areas"] else None
    return {
        "stages": stages,
        "dominant_area": dominant,
        "dominant_stage": stages.get(dominant, 1) if dominant else 1,
        "level": calc_level(doc["total_xp"]),
        "total_xp": doc["total_xp"],
        "xp_in_level": doc["total_xp"] % 100,
        "xp_for_next_level": 100,
        "streak": doc["streak"],
    }

@api_router.get("/users/{user_id}/quests/today")
async def get_today_quests(user_id: str):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    date_str = today_str()
    pool_quests = pick_daily_pool_quests(user_id, date_str, doc["growth_areas"])
    ai_q = await get_or_create_ai_quest(doc)
    quests = pool_quests[:]
    if ai_q:
        quests.append(ai_q)
    completed_ids = set(doc.get("completed_quest_ids", []))
    for q in quests:
        q["completed"] = q["id"] in completed_ids
    return {"date": date_str, "quests": quests}

@api_router.post("/users/{user_id}/quests/complete", response_model=CompleteQuestResponse)
async def complete_quest(user_id: str, body: CompleteQuestRequest):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    completed_ids = set(doc.get("completed_quest_ids", []))
    if body.quest_id in completed_ids:
        raise HTTPException(400, "Görev zaten tamamlandı")

    # Resolve quest details
    date_str = today_str()
    quests = pick_daily_pool_quests(user_id, date_str, doc["growth_areas"])
    ai_q = await get_or_create_ai_quest(doc)
    if ai_q:
        quests.append(ai_q)
    match = next((q for q in quests if q["id"] == body.quest_id), None)
    if not match:
        raise HTTPException(404, "Görev bulunamadı")

    old_level = calc_level(doc["total_xp"])
    old_area_xp = doc.get("area_xp", {}).get(match["area"], 0)
    old_stage = calc_stage(old_area_xp)
    xp = match["xp"]
    area = match["area"]
    doc["total_xp"] = doc.get("total_xp", 0) + xp
    doc["area_xp"] = doc.get("area_xp", {})
    doc["area_xp"][area] = doc["area_xp"].get(area, 0) + xp
    new_stage = calc_stage(doc["area_xp"][area])
    stage_up = None
    if new_stage > old_stage:
        stage_descs = STAGE_DESCRIPTIONS.get(area, [])
        desc = stage_descs[new_stage - 1] if 0 < new_stage <= len(stage_descs) else ""
        stage_up = {
            "area": area,
            "area_label": AREA_LABEL.get(area, area),
            "new_stage": new_stage,
            "description": desc,
        }
    doc["completed_quest_ids"] = list(completed_ids) + [body.quest_id]
    doc["total_completed"] = doc.get("total_completed", 0) + 1
    if match.get("is_ai"):
        doc["ai_quest_completed"] = True

    # Weekly log
    weekly = doc.get("weekly_completed", [])
    weekly.append({"date": date_str, "area": area, "xp": xp, "title": match["title"]})
    # keep only last 14 days
    cutoff = (datetime.now(timezone.utc).date() - timedelta(days=14)).strftime("%Y-%m-%d")
    weekly = [w for w in weekly if w["date"] >= cutoff]
    doc["weekly_completed"] = weekly

    # streak
    doc = update_streak(doc)

    # achievements
    new_ach = check_achievements(doc)
    doc["achievements_unlocked"] = list(doc.get("achievements_unlocked", [])) + new_ach

    new_level = calc_level(doc["total_xp"])
    leveled_up = new_level > old_level

    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "total_xp": doc["total_xp"],
            "area_xp": doc["area_xp"],
            "completed_quest_ids": doc["completed_quest_ids"],
            "total_completed": doc["total_completed"],
            "ai_quest_completed": doc["ai_quest_completed"],
            "weekly_completed": doc["weekly_completed"],
            "streak": doc["streak"],
            "last_active_date": doc["last_active_date"],
            "achievements_unlocked": doc["achievements_unlocked"],
        }}
    )

    return CompleteQuestResponse(
        user=user_response(doc),
        xp_gained=xp,
        new_achievements=new_ach,
        leveled_up=leveled_up,
        stage_up=stage_up,
    )

@api_router.get("/users/{user_id}/weekly-summary")
async def get_weekly_summary(user_id: str):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    weekly = doc.get("weekly_completed", [])
    week_start = week_start_str()
    this_week = [w for w in weekly if w["date"] >= week_start]
    xp_total = sum(w["xp"] for w in this_week)
    by_area: Dict[str, int] = {}
    for w in this_week:
        by_area[w["area"]] = by_area.get(w["area"], 0) + w["xp"]
    # daily breakdown (last 7 days)
    daily = []
    today = datetime.now(timezone.utc).date()
    for i in range(6, -1, -1):
        d = (today - timedelta(days=i))
        ds = d.strftime("%Y-%m-%d")
        count = sum(1 for w in weekly if w["date"] == ds)
        daily.append({"date": ds, "count": count, "weekday": d.strftime("%a")})
    return {
        "week_start": week_start,
        "quests_completed": len(this_week),
        "xp_gained": xp_total,
        "by_area": [
            {"area": a, "area_label": AREA_LABEL.get(a, a), "xp": v}
            for a, v in by_area.items()
        ],
        "daily": daily,
        "streak": doc.get("streak", 0),
    }

@api_router.get("/users/{user_id}/achievements")
async def get_achievements(user_id: str):
    doc = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Kullanıcı bulunamadı")
    unlocked = set(doc.get("achievements_unlocked", []))
    return {
        "achievements": [
            {**a, "unlocked": a["id"] in unlocked} for a in ACHIEVEMENTS
        ]
    }

@api_router.get("/meta/growth-areas")
async def meta_growth_areas():
    return {
        "areas": [
            {"id": a, "label": AREA_LABEL[a]} for a in GROWTH_AREAS
        ]
    }

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
