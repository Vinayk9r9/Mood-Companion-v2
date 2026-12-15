# Graph Report - Mood Companion v2  (2026-12-15)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 349 nodes · 557 edges · 15 communities (10 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 18,398 input · 110 output

## Community Hubs (Navigation)
- AI Chat Endpoint
- Emotion Prediction
- Frontend App Structure
- Package Dependencies
- Emotion Service
- AI Chat Service
- App TS Config
- Node TS Config
- UI Components
- Configuration Management
- Mediapipe Testing
- ESLint Rules
- Health Endpoints
- TS Config References

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 18 edges
2. `PreferenceProfile` - 17 edges
3. `react` - 16 edges
4. `compilerOptions` - 15 edges
5. `EmotionPrediction` - 12 edges
6. `AIChatService` - 10 edges
7. `FacialEmotionPrediction` - 10 edges
8. `VoiceEmotionPrediction` - 10 edges
9. `fuse_emotions()` - 10 edges
10. `rank_activities()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `ai_chat_endpoint()` --calls--> `ChatResponse`  [EXTRACTED]
  backend/app/api/v1/ai_chat.py → backend/app/models/__init__.py
- `health_check()` --calls--> `HealthResponse`  [EXTRACTED]
  backend/app/api/v1/health.py → backend/app/models/__init__.py
- `rank_movies()` --calls--> `MovieRecommendation`  [EXTRACTED]
  backend/app/services/recommendation_service.py → backend/app/models/__init__.py
- `get_movie_recommendations()` --calls--> `RecommendationResponse`  [EXTRACTED]
  backend/app/api/v1/recommendations.py → backend/app/models/__init__.py
- `_get_preferences()` --calls--> `PreferenceProfile`  [EXTRACTED]
  backend/app/api/v1/recommendations.py → backend/app/models/preferences.py

## Import Cycles
- None detected.

## Communities (15 total, 5 thin omitted)

### Community 0 - "AI Chat Endpoint"
Cohesion: 0.05
Nodes (23): ai_chat_endpoint(), health_check(), version(), get_activity_recommendations(), get_movie_recommendations(), get_music_recommendations(), _get_preferences(), save_feedback() (+15 more)

### Community 1 - "Emotion Prediction"
Cohesion: 0.06
Nodes (20): analyze_facial_emotion_endpoint(), analyze_voice_emotion_endpoint(), facial_model_available(), fuse_emotions_endpoint(), get_current_mood(), voice_model_available(), EmotionPrediction, ErrorResponse (+12 more)

### Community 2 - "Frontend App Structure"
Cohesion: 0.09
Nodes (25): App(), Header(), HeaderProps, AiCompanionPage(), AiCompanionState, aiResponse, initialState, openers (+17 more)

### Community 3 - "Package Dependencies"
Cohesion: 0.08
Nodes (31): dependencies, @heroicons/react@^2.2.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.7, devDependencies, oxlint@^1.97.0, @types/node@^26.6.12 (+23 more)

### Community 4 - "Emotion Service"
Cohesion: 0.07
Nodes (16): analyzeFacialEmotion(), AnalyzeFacialParams, AnalyzeVoiceParams, applyTemporalSmoothing(), CameraMicStatus, cameraMicStatus, defaultLayout, emotionApi (+8 more)

### Community 5 - "AI Chat Service"
Cohesion: 0.12
Nodes (10): aiApi, AIChatService, ChatHistory, ChatRequest, ChatResponse, conversationOpeners, Message, ResponseTone (+2 more)

### Community 6 - "App TS Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 7 - "Node TS Config"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 8 - "UI Components"
Cohesion: 0.15
Nodes (4): ButtonProps, CardProps, InputProps, MoodIndicatorProps

### Community 11 - "ESLint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Frontend App Structure` to `UI Components`, `Package Dependencies`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `AI Chat Endpoint` be split into smaller, more focused modules?**
  _Cohesion score 0.05030181086519115 - nodes in this community are weakly interconnected._
- **Why does `PreferenceProfile` connect `AI Chat Endpoint` to `Emotion Prediction`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Emotion Prediction` be split into smaller, more focused modules?**
  _Cohesion score 0.06240084611316764 - nodes in this community are weakly interconnected._
- **Should `Frontend App Structure` be split into smaller, more focused modules?**
  _Cohesion score 0.08788159111933395 - nodes in this community are weakly interconnected._
- **Should `Package Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07954545454545454 - nodes in this community are weakly interconnected._
- **Should `Emotion Service` be split into smaller, more focused modules?**
  _Cohesion score 0.06881720430107527 - nodes in this community are weakly interconnected._