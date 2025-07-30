# Personality Explorer

A Next.js application for speech-to-speech AI conversations with multiple model providers and voice synthesis capabilities.

<img src="public/image1.png" alt="Speech to Speech Interface" height="600">
<img src="public/image2.png" alt="Personality Configuration" height="600">


## Overview

Personality Explorer enables real-time voice conversations with AI models, supporting both text and voice inputs with speech synthesis outputs. The application integrates multiple AI providers to offer diverse conversation experiences with customizable personalities and voices.

## Key Features

### 🎯 Multi-Model Support
- **Qwen Models**: Qwen Omni Turbo and Qwen 2.5 Omni 7B for general conversations
- **Hume EVI 3**: Emotion-aware AI with advanced personality configurations
- **Model Switching**: Seamlessly switch between models during conversations

### 🎤 Voice Capabilities
- **Speech-to-Text**: Real-time voice transcription using Deepgram
- **Text-to-Speech**: High-quality voice synthesis with multiple voice options
- **Voice Selection**: Cherry, Ethan, Serena, Chelsie (model-dependent)
- **Audio Processing**: Advanced audio processing with microphone FFT visualization

### 🎭 Personality System
- **Custom Personalities**: Pre-configured AI personalities (Stanley, Quark, Iris, DJ-Byte)
- **System Prompts**: Editable system prompts for Qwen models
- **Emotion Tracking**: Real-time emotion analysis for Hume conversations


### 💬 Interactive Interface
- **Real-time Streaming**: Live conversation with streaming responses
- **Message History**: Complete conversation tracking and persistence
- **Visual Feedback**: Recording indicators, processing states, and audio visualization
- **Dark/Light Theme**: Toggle between dark and light modes

## Tech Stack

- **Framework**: Next.js 15.2.3 with Pages Router
- **Language**: TypeScript with strict configuration  
- **Styling**: Tailwind CSS v4.0.15
- **Database**: PostgreSQL with Prisma ORM
- **API Layer**: tRPC for type-safe API routes
- **State Management**: TanStack Query (@tanstack/react-query)
- **Voice Processing**: Deepgram for transcription, Hume for emotion-aware AI
- **Package Manager**: pnpm

## Getting Started

### Prerequisites

- Node.js 18+ 
- PostgreSQL database
- API keys for:
  - Deepgram (voice transcription)
  - OpenRouter (Qwen models)
  - Hume AI (EVI personalities)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd personality-explorer
```

2. Install dependencies:
```bash
pnpm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Configure the required environment variables:
```env
DATABASE_URL="postgresql://..."
DEEPGRAM_API_KEY="your-deepgram-key"
OPENROUTER_API_KEY="your-openrouter-key"
HUME_API_KEY="your-hume-key"
HUME_SECRET_KEY="your-hume-secret"
```

4. Set up the database:
```bash
pnpm db:push
```

5. Start the development server:
```bash
pnpm dev
```

The application will be available at `http://localhost:3000`

## Usage

### Starting a Conversation

1. **Select Model**: Choose between Qwen models or Hume EVI 3
2. **Choose Voice/Personality**: 
   - For Qwen: Select from available voices (Cherry, Ethan, Serena, Chelsie)
   - For Hume: Choose a personality configuration (Stanley, Quark, Iris, DJ-Byte)
3. **Configure System Prompt**: Edit the system prompt for Qwen models to customize behavior
4. **Start Recording**: Click "Record a Message" or "Start Call" to begin the conversation

### Voice Controls

- **Record**: Hold to record your voice message
- **Mute/Unmute**: Toggle microphone for Hume conversations
- **End Call**: Disconnect from active conversation
- **Visual Feedback**: Monitor audio levels with real-time FFT visualization

## Development

### Code Quality Commands

```bash
pnpm lint          # Run Biome linting with auto-fixes
pnpm typecheck     # TypeScript type checking  
pnpm precommit     # Run typecheck and lint (pre-commit hook)
```

### Project Structure

```
src/
├── pages/           # Next.js pages and API routes
├── components/      # React components
│   ├── hume/       # Hume-specific components
│   ├── voice/      # Voice interface components
│   └── ui/         # Reusable UI components
├── hooks/          # Custom React hooks
├── server/         # tRPC API layer
└── utils/          # Utility functions
```

## API Integration

### Supported Models

- **Qwen Omni Turbo**: Fast general-purpose conversational AI
- **Qwen 2.5 Omni 7B**: Advanced reasoning with voice I/O
- **Hume EVI 3**: Emotion-aware AI with personality configurations

### Voice Synthesis

- High-quality TTS with multiple voice options
- Streaming audio playback for responsive conversations
- Voice selection varies by model capability

## Contributing

1. Follow the existing code style (Biome configuration)
2. Run `pnpm typecheck` and `pnpm lint` before committing
3. Use TypeScript strictly - avoid `any` types
4. Implement proper error handling in both API and UI

## License

MIT License