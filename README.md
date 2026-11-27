# TeamFlow – AI-Powered Project Management System

A modern, beginner-friendly project management application designed to help users organize projects, manage tasks, track deadlines, collaborate with team members, and get assistance from an AI-powered assistant.

TeamFlow provides a clean dashboard, project tracking, task management, notifications, customizable settings, and multilingual AI support — all in one place.

## Features

- **Dashboard** — Overview of projects, pending tasks, completed tasks, deadlines, and activity.
- **Project Management** — Create, edit, delete, and organize projects.
- **Task Management** — Add tasks, assign priorities, set deadlines, and update task statuses.
- **Team Collaboration** — Manage team members and project-related activities.
- **AI Assistant** — Ask questions about projects, tasks, deadlines, and summaries.
- **Multilingual AI** — AI assistant understands and responds in English, Telugu, Hindi, Tamil, Kannada, Malayalam, and mixed-language conversations.
- **AI Project Summaries** — Generate summaries of projects and tasks.
- **Smart Task Assistance** — Ask AI about pending tasks, upcoming deadlines, and project progress.
- **Notifications** — Get updates about tasks, deadlines, and project activities.
- **Settings** — Customize account preferences, appearance, language, notifications, privacy, and AI preferences.
- **Dark Mode & Light Mode** — Switch between dark and light themes.
- **Responsive Design** — Works across desktop, tablet, and mobile screens.
- **Authentication** — Secure user login and account management.
- **Database Integration** — Store projects, tasks, team details, and user settings.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript |
| UI | Tailwind CSS, modern responsive components |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| AI Integration | OpenAI API |
| Server Functions | Supabase Edge Functions |
| Development | Bolt |

## Main Modules

### 1. Dashboard

- View total projects.
- Track pending and completed tasks.
- View upcoming deadlines.
- Check recent activities.
- Monitor project progress.

### 2. Project Management

- Create new projects.
- Edit project information.
- Delete projects.
- Set project deadlines.
- Track project status.
- View individual project details.

### 3. Task Management

- Create tasks within projects.
- Set task priority.
- Assign deadlines.
- Update task status.
- View pending, completed, and overdue tasks.

### 4. TeamFlow AI

The AI assistant helps users manage their work more easily.

Users can ask questions such as:

- Which tasks are pending?
- Summarize my project.
- What deadlines are approaching?
- What tasks should I complete first?
- Give me an overview of my project progress.

The AI assistant supports multiple languages and understands natural language, including mixed-language messages.

### 5. Settings

The Settings page includes:

- **Appearance** — Dark mode and light mode.
- **Language** — Change the application language.
- **Account** — Manage user profile details.
- **Notifications** — Control notification preferences.
- **Privacy & Security** — Account security and session-related settings.
- **AI Preferences** — Configure AI assistant preferences.

## Project Structure

```text
TeamFlow/
│
├── src/
│   ├── components/
│   │   ├── Dashboard/
│   │   ├── Projects/
│   │   ├── Tasks/
│   │   ├── Team/
│   │   ├── AI/
│   │   └── Settings/
│   │
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Projects.tsx
│   │   ├── Tasks.tsx
│   │   ├── Team.tsx
│   │   └── Settings.tsx
│   │
│   ├── services/
│   │   ├── aiService.ts
│   │   └── projectService.ts
│   │
│   ├── integrations/
│   │   └── supabase/
│   │
│   ├── hooks/
│   ├── contexts/
│   ├── utils/
│   └── styles/
│
├── public/
├── package.json
├── README.md
└── configuration files
```

## Setup & Running

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

Create or connect your Supabase project.

Configure:

- Supabase project URL
- Supabase publishable/anon key
- Database tables
- Authentication
- Row Level Security (RLS) policies
- Edge Functions

### 3. Configure AI

Add the required AI configuration through the secure environment variables or platform Secrets.

```text
OPENAI_API_KEY
OPENAI_MODEL
```

Never expose secret API keys in frontend code or public GitHub repositories.

### 4. Run the Application

```bash
npm run dev
```

Open the local development URL displayed in your terminal.

## How to Demo

1. Open the TeamFlow dashboard.
2. Create a new project.
3. Add tasks and set deadlines.
4. Change task priorities and statuses.
5. View project progress on the dashboard.
6. Open TeamFlow AI and ask for a project summary.
7. Ask about pending tasks and upcoming deadlines.
8. Try asking questions in different languages.
9. Open Settings and switch between dark and light mode.
10. Change language and notification preferences.

## Security Notes

- Authentication is handled through Supabase Auth.
- Database access is protected using Row Level Security.
- Users should only access projects and tasks they are authorized to view.
- Project creation and modification must follow correct authorization policies.
- API keys must be stored securely in environment variables or server-side secrets.
- AI requests should be handled securely through backend functions.
- User sessions must be validated before performing protected operations.
- Team membership and project permissions must be checked correctly.

## Troubleshooting

### AI Assistant Not Working

- Verify the AI API key is configured correctly.
- Verify the AI model name is configured.
- Check the backend/Edge Function logs.
- Make sure the user session is valid.
- Ensure the AI request is sent through the correct backend function.

### Permission Denied While Creating Projects

- Check Supabase authentication.
- Check the project database policies.
- Verify Row Level Security policies.
- Check project ownership and membership rules.
- Ensure the insert operation uses the correct authenticated user ID.

### Session Expired

- Log in again.
- Refresh the application.
- Ensure session validation and refresh are configured correctly.

## Future Improvements

- Real-time team collaboration.
- Advanced analytics and reports.
- Calendar integration.
- Task reminders.
- File attachments.
- More AI-powered productivity tools.
- Additional language support.

## License

This project is developed as a learning and portfolio project.
