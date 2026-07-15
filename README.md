# 🥗 NutriWise AI

> **Intelligent Nutrition Agent** — Powered by **IBM Granite** on **IBM watsonx.ai**

NutriWise AI is a production-ready Flask web application that provides personalised Indian nutrition guidance, meal planning, BMI and calorie calculations, and family health profile management — all driven by IBM's Granite large language models via watsonx.ai.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🤖 **AI Nutrition Chatbot** | Chat with IBM Granite for personalised advice |
| 🍽️ **Weekly Meal Planner** | 7-day Indian vegetarian / non-veg meal plans |
| ⚖️ **BMI Calculator** | BMI with category, AI tip, and gauge chart |
| 🔥 **Calorie Calculator** | Mifflin-St Jeor TDEE + macro breakdown |
| 💧 **Water Intake Tracker** | Daily hydration goal with glass-by-glass tracking |
| 👨‍👩‍👧‍👦 **Family Profiles** | Multiple family members with individual settings |
| 💊 **Condition-based Diets** | Diabetes, PCOS, Hypertension, Heart Health, etc. |
| 🔄 **Food Substitutions** | Healthier Indian alternatives to common foods |
| 📥 **PDF Download** | Download meal plans and diet recommendations |
| 🌙 **Dark / Light Mode** | System-aware theme toggle |
| 📱 **Mobile Responsive** | Bootstrap 5 responsive on all devices |

---

## 🏗️ Project Structure

```
nutriwise-ai/
├── app.py                      # Main Flask app + all routes
├── config/
│   ├── __init__.py
│   └── config.py               # Env-based configuration
├── services/
│   ├── __init__.py
│   └── watsonx_service.py      # IBM watsonx.ai REST integration + AGENT_INSTRUCTIONS
├── utils/
│   ├── __init__.py
│   └── nutrition_helpers.py    # BMI, calorie, water, substitution utilities
├── templates/
│   ├── base.html               # Shared layout (navbar, footer, theme)
│   ├── index.html              # Dashboard
│   ├── chat.html               # AI Chatbot
│   ├── meal_planner.html       # Meal Planner
│   ├── calculators.html        # BMI + Calorie + Water calculators
│   ├── family.html             # Family profile management
│   ├── substitutions.html      # Food substitution finder
│   └── errors/
│       ├── 404.html
│       └── 500.html
├── static/
│   ├── css/
│   │   └── app.css             # Full custom stylesheet
│   └── js/
│       ├── app.js              # Global utilities (theme, toast, API helpers)
│       ├── dashboard.js        # Dashboard charts + water tracker
│       ├── chat.js             # Chat UI logic
│       ├── meal_planner.js     # Meal plan generation & download
│       ├── calculators.js      # Calculator pages
│       ├── family.js           # Profile CRUD
│       └── substitutions.js    # Substitution search
├── requirements.txt
├── .env.example
└── README.md
```

---

## 🚀 Quick Start (Local)

### 1. Clone the repository

```bash
git clone https://github.com/your-username/nutriwise-ai.git
cd nutriwise-ai
```

### 2. Create and activate a virtual environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in your IBM Cloud credentials:

```env
IBM_API_KEY=your_ibm_cloud_api_key
IBM_PROJECT_ID=your_watsonx_project_id
IBM_WATSONX_URL=https://us-south.ml.cloud.ibm.com
IBM_MODEL_ID=ibm/granite-8b-code-instruct
FLASK_SECRET_KEY=your-secret-key
```

### 5. Run the application

```bash
python app.py
```

Open your browser at **http://localhost:5000**

---

## 🔑 Getting IBM watsonx.ai Credentials

1. **IBM Cloud Account** — Sign up at [cloud.ibm.com](https://cloud.ibm.com)
2. **API Key** — Go to _Manage → Access (IAM) → API keys → Create_
3. **watsonx.ai Project** — Visit [dataplatform.cloud.ibm.com](https://dataplatform.cloud.ibm.com)
   - Create a new project → copy the **Project ID** from Settings
4. **Service URL** — Usually `https://us-south.ml.cloud.ibm.com`

### Supported IBM Granite Models

| Model ID | Description |
|---|---|
| `ibm/granite-8b-code-instruct` | Granite 8B Code Instruct – general instruction-following (default) |
| `ibm/granite-guardian-3-8b` | Granite Guardian 3 8B – content-safety classifier |

---

## 🎨 Customising the AI Agent

Open [`services/watsonx_service.py`](services/watsonx_service.py) and edit the `AGENT_INSTRUCTIONS` string to customise:

- **Personality** — tone, name, style of responses
- **Food preferences** — regional cuisine, ingredient priorities
- **Diet specialisations** — add new health conditions
- **Safety rules** — calorie limits, medical disclaimers
- **Response format** — structure, length, use of emojis

---

## 🌐 Deployment

### Production with Gunicorn

```bash
gunicorn app:app \
  --bind 0.0.0.0:5000 \
  --workers 4 \
  --timeout 120 \
  --log-level info
```

### IBM Cloud — Code Engine (Recommended)

```bash
# 1. Build container
docker build -t nutriwise-ai .

# 2. Push to IBM Container Registry
ibmcloud cr login
ibmcloud cr namespace-add nutriwise
docker tag nutriwise-ai us.icr.io/nutriwise/nutriwise-ai:latest
docker push us.icr.io/nutriwise/nutriwise-ai:latest

# 3. Deploy to Code Engine
ibmcloud ce project select --name my-project
ibmcloud ce application create \
  --name nutriwise-ai \
  --image us.icr.io/nutriwise/nutriwise-ai:latest \
  --port 5000 \
  --env IBM_API_KEY=$IBM_API_KEY \
  --env IBM_PROJECT_ID=$IBM_PROJECT_ID
```

### Dockerfile

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:5000", "--workers", "2", "--timeout", "120"]
```

---

## 🏥 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Send chat message, get AI reply |
| `POST` | `/api/chat/clear` | Clear conversation history |
| `POST` | `/api/meal-plan` | Generate a meal plan |
| `POST` | `/api/bmi` | Calculate BMI |
| `POST` | `/api/calories` | Calculate daily calories |
| `POST` | `/api/water` | Calculate water intake |
| `GET/POST` | `/api/water/log` | Track daily water glasses |
| `GET/POST` | `/api/family` | Manage family profiles |
| `DELETE` | `/api/family/<id>` | Delete a family profile |
| `POST` | `/api/substitutions` | Find food substitutions |
| `POST` | `/api/diet-recommendation` | Get condition-specific diet advice |
| `GET` | `/api/health` | Health check |

---

## ⚠️ Medical Disclaimer

NutriWise AI provides **general nutritional information only**. It is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider or registered dietitian before making significant dietary changes, especially if you have a medical condition.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push and open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

*Built with ❤️ using IBM Granite on watsonx.ai*
"# NutriWise-AI" 
