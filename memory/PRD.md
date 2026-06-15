# Growth RPG — Kişisel Gelişim RPG'si

## Vision
Hayatındaki gerçek ilerlemenin dijital bir karakterin evrimine yansıdığı, günde 60 saniyeden kısa süren bir kişisel gelişim RPG'si. Bir habit tracker DEĞİL — karakter merkezli duygusal bağ kuran, Duolingo benzeri uzun vadeli motivasyon döngüsü.

## Core Principles
1. Karakter ürünün merkezi
2. Karakter görsel olarak evrilir
3. Kullanıcı karakterine duygusal bağ kurar
4. Karakter evrimi gerçek hayattaki gelişimi temsil eder
5. Günlük kullanım hızlı ve frictionsiz
6. İlerleme anlamlı hissedilir
7. Ürün son derece basit

## User Flow

### Onboarding
1. İsim girilir
2. 6 gelişim alanından max 3 tanesi seçilir
3. Karakter oluşturulur, ana ekrana yönlenir

### Daily Loop (<60s)
1. Uygulamayı aç
2. Karakteri gör (XP barı, seviye, seri)
3. 3 günlük görev gör (2 havuzdan + 1 haftalık AI özel)
4. Görevlere dokun → tamamla
5. XP kazan, seri ilerlet, karakter evrilir
6. Uygulamadan çık

## Progression System
- **XP per görev**: 15 TP (havuz), 30 TP (haftalık AI)
- **Seviye**: `total_xp // 100 + 1`
- **Karakter Stage**: alan başına `area_xp // 80 + 1` (max 5 stage)
- **Streak**: ardışık günlerde ≥1 görev → +1; 1+ günlük boşluk → reset
- **Dominant Area**: en yüksek `area_xp` olan alan karakterin görsel temasını belirler

## Character Evolution
Her gelişim alanı için 5 evrim aşaması. Layered avatar sistemi: base body + outfit + accessory. Emoji + soft cream mascot.

| Alan | Stage 1→5 |
|---|---|
| Yazılım | base → ☕ → 🧥+☕ → 🧥+💻 → 🕶️+💻 |
| Okuma | base → 📖 → 🧣+📖 → 👓+📚 → 🎓+📜 |
| Dil | base → 🗺️ → 🎒+🗺️ → 🎩+🧭 → 🧥+🌍 |
| Fitness | base → 🎽 → 🎽+💧 → 🥋+🏋️ → 🏆+💪 |
| Kariyer | base → 📝 → 👔+📝 → 🤵+💼 → 🎖️+🏆 |
| Sosyal | base → 😊 → 🎉+😊 → 🎤+📣 → ✨+🌟 |

## Achievements (8)
- İlk Adım (1 görev), 3/7/30 Gün Seri, Seviye 5/10, Çok Yönlü (3 alan), Özel Görev (AI quest)

## Tech Stack
- **Backend**: FastAPI + Motor (MongoDB) + emergentintegrations (Claude Sonnet via Universal LLM Key)
- **Frontend**: Expo SDK 54, expo-router, react-native-reanimated, react-native-keyboard-controller, expo-haptics, @expo/vector-icons
- **Storage**: AsyncStorage (user_id only); all gameplay state on backend

## API Endpoints (all under /api)
- GET `/meta/growth-areas`
- POST `/users`, GET/PATCH `/users/{id}`
- GET `/users/{id}/character`
- GET `/users/{id}/quests/today`
- POST `/users/{id}/quests/complete`
- GET `/users/{id}/weekly-summary`
- GET `/users/{id}/achievements`

## MVP Scope (shipped)
✅ Onboarding (name + max 3 areas)
✅ Home with layered evolving avatar
✅ 3 daily quests (deterministic pool + AI weekly)
✅ XP / level / streak
✅ Weekly summary (7-day chart + by-area)
✅ 8 Achievements
✅ Settings (edit name/areas + reset)
✅ Tamamen Türkçe UI

## Risks & Future
- **Risk**: Aynı pool görevleri tekrarlanabilir → ileride alan başına 30+ görev
- **Risk**: Karakter "yeni evrim" duygusu sıkılaşabilir → seviye-up animasyonu/celebration screen
- **Risk**: Streak kaybı motivasyon kırar → "freeze" mekaniği
- **Future**: Karakter bahçesi/oda evrimi, arkadaşlarla karşılaştırma, hatırlatma bildirimleri
