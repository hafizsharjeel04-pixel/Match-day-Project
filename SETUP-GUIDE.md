# MatchDay: Setup Guide (aasaan Roman Urdu mein)

Is guide se aap MatchDay ko pehle apne PC par chalayenge, phir internet par publish karenge. Har step ek ek karke karein. Agar kahin atak jayein to Claude ko screenshot ya error ka text bhej dein.

Kul 4 hisse hain:

1. **Hissa A:** Zaroori programs install karna (5 minute)
2. **Hissa B:** Database banana, yani Supabase (10 minute)
3. **Hissa C:** Website apne PC par chalana (5 minute)
4. **Hissa D:** Website internet par publish karna, yani Vercel (15 minute)

---

## Hissa A: Programs install karein

### A1. Node.js
Website chalane ke liye Node.js chahiye.

1. Browser mein **https://nodejs.org** kholein.
2. Bara sa **LTS** wala button dabayein aur file download karein.
3. Download hui file par double-click karein aur har jagah **Next** dabate jayein, phir **Install**.
4. Check karne ke liye Start menu mein **cmd** likhein aur **Command Prompt** kholein. Wahan likhein:
   ```
   node -v
   ```
   Enter dabayein. Agar `v22.x.x` ya `v24.x.x` jaisa number aaye to Node.js install ho gaya ✅

### A2. VS Code (optional, lekin faidemand)
Code dekhne aur terminal kholne ke liye **https://code.visualstudio.com** se VS Code install kar lein.

---

## Hissa B: Database (Supabase)

### B1. Account aur project banayein
1. **https://supabase.com** kholein aur **Start your project** dabayein.
2. GitHub ya email se sign up karein.
3. **New project** dabayein:
   - **Name:** `matchday`
   - **Database Password:** koi mazboot password likhein aur **kahin save kar lein**.
   - **Region:** Asia wala chunein (Mumbai ya Singapore), ye Pakistan ke qareeb hain.
4. **Create new project** dabayein aur 1–2 minute intezar karein.

### B2. Database ki tables banayein
1. Left side menu mein **SQL Editor** par click karein.
2. **New query** dabayein.
3. Project folder mein `supabase` folder kholein, phir **`SETUP_ALL.sql`** file ko Notepad mein kholein.
4. Saara text select karein (**Ctrl+A**), copy karein (**Ctrl+C**), aur Supabase ke SQL Editor mein paste karein (**Ctrl+V**).
5. Neeche right par **Run** dabayein.
6. Agar "Success" aaye to database tayyar hai ✅
   *Agar koi warning popup aaye (jaise "destructive operation"), to bhi **Run** karein. Ye file pehli dafa ke liye hi bani hai.*

### B3. Keys copy karein
1. Supabase mein upar **Connect** button dabayein, ya **Project Settings → API Keys** mein jayein.
2. Aap ko do cheezen chahiye:
   - **Project URL**, jo `https://xxxx.supabase.co` jaisa hota hai
   - **Publishable key**, jo `sb_publishable_...` se shuru hoti hai. Agar ye nazar na aaye to **anon public** key bhi chalegi.
3. Dono ko Notepad mein copy kar lein.

⚠️ **"service_role" / "secret" key kabhi kisi ko na dein aur kahin na lagayein.** MatchDay ko is ki zaroorat nahi hai.

### B4. Email links ki settings
1. **Authentication → URL Configuration** mein jayein.
2. **Site URL** mein likhein: `http://localhost:3000`
3. **Redirect URLs** mein **Add URL** dabayein aur likhein: `http://localhost:3000/**`
4. **Save** karein.

> **Testing ke liye tip:** Supabase ki free email service ghante mein sirf chand emails bhejti hai. Testing ke dauran aap **Authentication → Sign In / Providers → Email** mein **"Confirm email"** band kar sakte hain. Publish karne se pehle ise wapas on kar dein.

---

## Hissa C: Website apne PC par chalayein

### C1. `.env.local` file banayein
1. Project folder (`Documents\MatchDay`) kholein.
2. Wahan **`.env.example`** naam ki file hai. Ise copy karke isi folder mein paste karein, aur copy ka naam badal kar **`.env.local`** rakhein.
   *Agar Windows file ka extension na dikhaye: File Explorer mein **View → Show → File name extensions** on kar dein.*
3. `.env.local` ko Notepad mein kholein aur B3 wali values daalein:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://aap-ka-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_aap-ki-key
   NEXT_PUBLIC_SITE_URL=
   ```
4. Save karein (**Ctrl+S**).

### C2. Website start karein
1. `Documents\MatchDay` folder kholein.
2. Upar address bar mein click karein, wahan **`cmd`** likhein aur Enter dabayein. Is folder mein Command Prompt khul jayega.
3. Ye likhein aur Enter dabayein (pehli dafa 1–3 minute lagenge):
   ```
   npm install
   ```
4. Phir ye likhein:
   ```
   npm run dev
   ```
5. Jab `Ready` likha aaye to browser mein **http://localhost:3000** kholein. MatchDay website nazar aayegi 🎉

*Band karne ke liye Command Prompt mein **Ctrl+C** dabayein. Dobara chalane ke liye sirf `npm run dev` likhna kaafi hai.*

### C3. Khud ko Super Admin banayein
1. Website par **Sign up** karein, apne email ke saath.
2. Email mein aaye link par click karein. Agar "Confirm email" band kiya tha to ye step nahi hoga.
3. Supabase → **SQL Editor → New query** mein jayein.
4. `supabase\MAKE_SUPER_ADMIN.sql` ka text paste karein. Us mein `your-email@example.com` ki jagah **apna email** likhein aur **Run** karein.
5. Website par page refresh karein. Upar menu mein **Admin** aur **My Venue** aa jayenge ✅

### C4. Demo data (optional, presentation ke liye)
SQL Editor mein `supabase\DEMO_DATA.sql` paste karke **Run** karein. Is se "Karachi Kickoff Arena" naam ka venue ban jayega, jis ki 2 branches aur 4 courts hain, aur aap foran booking test kar sakte hain.

### C5. Sab kuch test karne ka tareeqa
1. **Super Admin** ke taur par: Admin → Venues → naya business banayein.
2. Ek doosre email se naya account banayein (Sub-Admin ke liye). Admin → Venues → business kholein → us user ko **Assign as Sub-Admin** karein.
3. Sub-Admin ke account se: **My Venue** → Branches → branch add karein → court add karein → schedule aur price daalein → **Submit for approval**.
4. Super Admin se: business ka status **Published** karein.
5. Teesre account (Player) se: **Find a venue** → venue → activity → court → date → slot → **Request booking**.
6. Sub-Admin se: **Booking requests** → **Confirm**.
7. Player se: **Squads** → squad banayein → invite link copy karke doosre account se kholein → booking page se **Create match** → RSVP.

---

## Hissa D: Internet par publish karein (Vercel)

Is ke liye do free accounts chahiye: **GitHub**, jahan code rakha jayega, aur **Vercel**, jo website chalayega.

### D1. Code GitHub par daalein (GitHub Desktop se, sab se aasaan)
1. **https://github.com** par account banayein.
2. **https://desktop.github.com** se **GitHub Desktop** install karein aur usi account se login karein.
3. GitHub Desktop mein **File → Add local repository** chunein aur `Documents\MatchDay` folder select karein.
   - Agar likha aaye "This directory does not appear to be a Git repository", to **create a repository** par click karein, phir **Create repository** dabayein.
4. Upar **Publish repository** dabayein.
   - ✅ **"Keep this code private"** tick rehne dein.
   - **Publish repository** dabayein.

*`.env.local` aur `node_modules` khud hi upload nahi honge, `.gitignore` file in ko rok deti hai. Ye sahi hai, kyunke keys GitHub par nahi jaani chahiyen.*

### D2. Vercel par deploy karein
1. **https://vercel.com** kholein → **Sign Up** → **Continue with GitHub**.
2. **Add New… → Project** chunein.
3. List mein **MatchDay** repository ke saath **Import** dabayein.
4. **Environment Variables** khol kar ye do variables daalein (wahi values jo `.env.local` mein hain):
   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | aap ka Supabase URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | aap ki publishable key |
5. **Deploy** dabayein aur 1–3 minute intezar karein.
6. Mubarak ho 🎉 Aap ko `https://matchday-xxxx.vercel.app` jaisa link milega. Yahi aap ki live website hai.

### D3. Supabase ko live link batayein (zaroori)
1. Supabase → **Authentication → URL Configuration** mein jayein.
2. **Site URL** ko apne Vercel link se badal dein, jaise `https://matchday-xxxx.vercel.app`
3. **Redirect URLs** mein ye bhi add karein: `https://matchday-xxxx.vercel.app/**`
   (`http://localhost:3000/**` bhi rehne dein taake PC par bhi chalta rahe.)
4. **Save** karein.
5. Vercel → Project → **Settings → Environment Variables** mein `NEXT_PUBLIC_SITE_URL` = `https://matchday-xxxx.vercel.app` add karein, phir **Deployments** mein jaa kar latest deployment par **⋯ → Redeploy** karein.

### D4. Aage changes kaise publish hon
Code badalne ke baad GitHub Desktop mein:
1. Neeche **Summary** mein likhein ke kya badla.
2. **Commit to main** dabayein.
3. **Push origin** dabayein.

Vercel khud hi nayi website bana dega. Kuch karne ki zaroorat nahi.

---

## Masle aur hal

| Masla | Hal |
|---|---|
| "MatchDay is not connected to Supabase yet" | `.env.local` theek nahi bani. File ka naam (`.env.local.txt` na ho) aur values check karein, phir `npm run dev` dobara chalayein. |
| `'npm' is not recognized` | Node.js install nahi hua, ya install ke baad Command Prompt band karke dobara nahi khola. |
| Sign up ke baad email nahi aayi | Spam folder check karein. Testing ke liye "Confirm email" band kar dein (B4). |
| Email link kholne par "invalid or expired" | B4 / D3 ke Redirect URLs check karein. |
| Image upload nahi ho rahi | `SETUP_ALL.sql` poori run hui thi? Storage → `media` bucket hona chahiye. |
| Venue search mein nazar nahi aa raha | Business **Published** ho, branch **Active** ho, court active ho aur us ka schedule bana ho. |
| Vercel par build fail | Environment Variables ke naam bilkul sahi hon. Error ka screenshot Claude ko bhejein. |
