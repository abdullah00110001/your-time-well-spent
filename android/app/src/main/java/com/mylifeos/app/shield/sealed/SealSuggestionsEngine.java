package com.mylifeos.app.shield.sealed;

import android.content.Context;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class SealSuggestionsEngine {

    public enum Category { MIND, BODY, SOCIAL, HOME, CREATIVE }

    public static class Suggestion {
        public final int id;
        public final Category category;
        public final String titleEn;
        public final String titleBn;
        public final String subtitleEn;
        public final String subtitleBn;
        public final String icon;

        public Suggestion(int id, Category category, String titleEn, String titleBn,
                          String subtitleEn, String subtitleBn, String icon) {
            this.id = id;
            this.category = category;
            this.titleEn = titleEn;
            this.titleBn = titleBn;
            this.subtitleEn = subtitleEn;
            this.subtitleBn = subtitleBn;
            this.icon = icon;
        }
    }

    private static final List<Suggestion> CATALOG = new ArrayList<>();

    static {
        // --- MIND (1-8) ---
        CATALOG.add(new Suggestion(1, Category.MIND, "Deep Breathing", "গভীর শ্বাস নিন", "4-7-8 breathing for 3 minutes", "৩ মিনিটের জন্য ৪-৭-৮ শ্বাসের অনুশীলন করুন", "🫁"));
        CATALOG.add(new Suggestion(2, Category.MIND, "Mindful Reading", "মনোযোগ দিয়ে পড়ুন", "Read 5 pages of a physical book", "যেকোনো বইয়ের ৫টি পৃষ্ঠা পড়ুন", "📖"));
        CATALOG.add(new Suggestion(3, Category.MIND, "Brain Dump", "ভাবনাগুলো লিখে ফেলুন", "Write down everything cluttering your mind", "মাথায় যা কিছু ঘুরপাক খাচ্ছে তা ডায়েরিতে লিখুন", "✍️"));
        CATALOG.add(new Suggestion(4, Category.MIND, "Silent Contemplation", "নীরব চিন্তা", "Sit in silence with zero screens for 5m", "স্ক্রিন ছাড়া ৫ মিনিট চোখ বন্ধ করে শান্ত থাকুন", "🧘"));
        CATALOG.add(new Suggestion(5, Category.MIND, "Gratitude Note", "কৃতজ্ঞতা প্রকাশ", "Name 3 small blessings from today", "আজকের ৩টি সুন্দর নিয়ামতের কথা স্মরণ করুন", "🤲"));
        CATALOG.add(new Suggestion(6, Category.MIND, "Learn a Proverb", "একটি নতুন বাণী শিখুন", "Reflect on an ancient timeless quote", "একটি জ্ঞানগর্ভ প্রবাদ নিয়ে গভীর চিন্তা করুন", "💡"));
        CATALOG.add(new Suggestion(7, Category.MIND, "Window Gazing", "জানালার বাইরে তাকান", "Look at the furthest point outside for 3m", "৩ মিনিট জানালার বাইরে দূর দিগন্তে তাকিয়ে থাকুন", "🪟"));
        CATALOG.add(new Suggestion(8, Category.MIND, "Dhikr & Meditation", "জিকির ও ধ্যান", "Recite tasbeeh or chant peaceful words", "শান্ত মনে তসবিহ বা পছন্দের ভালো চিন্তা করুন", "📿"));

        // --- BODY (9-16) ---
        CATALOG.add(new Suggestion(9, Category.BODY, "Drink Cool Water", "এক গ্লাস জল পান করুন", "Sip slowly while sitting down", "বসে শান্তভাবে ধীরে ধীরে পানি পান করুন", "💧"));
        CATALOG.add(new Suggestion(10, Category.BODY, "Shoulder & Neck Stretch", "ঘাড় ও কাঁধের স্ট্রেচ", "Release desk tension with gentle rolls", "আলতোভাবে ঘাড় ও কাঁধ কয়েকবার ঘুরিয়ে রিল্যাক্স করুন", "🙆"));
        CATALOG.add(new Suggestion(11, Category.BODY, "Quick 10 Pushups", "১০টি পুশআপ বা স্কোয়াট", "Wake up your physical energy", "শরীরে চনমনে শক্তি আনতে হালকা ব্যায়াম করুন", "💪"));
        CATALOG.add(new Suggestion(12, Category.BODY, "Barefoot Walk", "খালি পায়ে হাঁটা", "Walk on cool floor or grass for 4m", "মেঝেতে বা ঘাসের ওপর কিছুক্ষণ খালি পায়ে হাঁটুন", "👣"));
        CATALOG.add(new Suggestion(13, Category.BODY, "Eye Rest 20-20-20", "চোখকে আরাম দিন", "Rest eyes on something green 20ft away", "২০ ফুট দূরের কোনো সবুজ গাছের দিকে ২০ সেকেন্ড তাকান", "👁️"));
        CATALOG.add(new Suggestion(14, Category.BODY, "Fresh Air Inhale", "উন্মুক্ত হাওয়া নিন", "Step to the balcony or porch", "বারান্দায় বা বাইরে গিয়ে কিছুক্ষণ তাজা বাতাস নিন", "🍃"));
        CATALOG.add(new Suggestion(15, Category.BODY, "Wash Face with Cold Water", "মুখে ঠান্ডা জলের ঝাপটা", "Instantly shock drowsiness away", "ঠান্ডা জল দিয়ে মুখ ধুয়ে ফ্রেশ হয়ে নিন", "🚿"));
        CATALOG.add(new Suggestion(16, Category.BODY, "Full Body Stretch", "পুরো শরীর প্রসারিত করুন", "Reach for the ceiling on tiptoes", "পায়ের আঙুলে ভর দিয়ে হাত তুলে পুরো শরীর টানটান করুন", "🤸"));

        // --- SOCIAL (17-24) ---
        CATALOG.add(new Suggestion(17, Category.SOCIAL, "Smile at Someone", "কাউকে দেখে হাসুন", "Share warmth with family or a peer", "পরিবারের কাউকে আন্তরিক একটি সুন্দর হাসি দিন", "😊"));
        CATALOG.add(new Suggestion(18, Category.SOCIAL, "Offer Help at Home", "বাসার কাজে সাহায্য করুন", "Ask family if they need anything right now", "মাকে বা প্রিয়জনকে জিজ্ঞেস করুন কোনো সাহায্য লাগবে কিনা", "🤝"));
        CATALOG.add(new Suggestion(19, Category.SOCIAL, "Real Conversation", "একটি আসল গল্প করুন", "Talk to someone in the room face to face", "ফোনের বাইরে ঘরের কারও সাথে সরাসরি কথা বলুন", "💬"));
        CATALOG.add(new Suggestion(20, Category.SOCIAL, "Appreciate Someone", "কারও প্রশংসা করুন", "Tell a family member you value them", "কাছের মানুষটির একটি ভালো গুণের প্রশংসা করুন", "❤️"));
        CATALOG.add(new Suggestion(21, Category.SOCIAL, "Call Parents / Grandparents", "মা-বাবাকে ফোন করুন", "A 2-minute check-in brings joy", "মা-বাবা বা মুরুব্বীদের খোঁজ নিতে ছোট একটি ফোন দিন", "📞"));
        CATALOG.add(new Suggestion(22, Category.SOCIAL, "Pet or Bird Care", "পোষা প্রাণীর যত্ন", "Feed the birds or spend time with a pet", "বারান্দায় পাখিকে কিছু খাবার দিন বা পোষা প্রাণীকে আদর করুন", "🐦"));
        CATALOG.add(new Suggestion(23, Category.SOCIAL, "Write a Thank You Postcard", "ধন্যবাদ চিরকুট", "Leave a sweet note for someone to find", "ছোট কাগজে ধন্যবাদ লিখে কারও টেবিলে রেখে দিন", "💌"));
        CATALOG.add(new Suggestion(24, Category.SOCIAL, "Active Listening", "মন দিয়ে শুনুন", "Listen to someone without interrupting", "কোনো বাধা না দিয়ে মনোযোগ দিয়ে কারও কথা শুনুন", "👂"));

        // --- HOME (25-32) ---
        CATALOG.add(new Suggestion(25, Category.HOME, "Clear Your Desk", "টেবিল পরিষ্কার করুন", "Clear cups, papers and dust your surface", "কাজের টেবিল থেকে অপ্রয়োজনীয় জিনিস সরিয়ে ফেলুন", "🧹"));
        CATALOG.add(new Suggestion(26, Category.HOME, "Make Your Bed", "বিছানা গুছিয়ে নিন", "A neat bed immediately clears the mind", "বিছানাটা ঝেড়ে সুন্দর করে গুছিয়ে ফেলুন", "🛏️"));
        CATALOG.add(new Suggestion(27, Category.HOME, "Water the Plants", "গাছে পানি দিন", "Tend to indoor or balcony greenery", "টবের গাছগুলোতে পরিমিত জল ঢালুন", "🪴"));
        CATALOG.add(new Suggestion(28, Category.HOME, "Organize One Drawer", "একটি ড্রয়ার সাজান", "Fix one small space of clutter", "আলমারি বা টেবিলের যেকোনো একটি ড্রয়ার সাজিয়ে নিন", "🗄️"));
        CATALOG.add(new Suggestion(29, Category.HOME, "Put Shoes in Order", "জুতো গুছিয়ে রাখুন", "Straighten the doorway entryway", "ঘরের দরজার সামনের জুতো বা স্যান্ডেলগুলো গুছিয়ে রাখুন", "👞"));
        CATALOG.add(new Suggestion(30, Category.HOME, "Wash One Mug", "মগ বা প্লেট ধুয়ে ফেলুন", "Do a micro-chore instantly", "ব্যবহৃত কাপ বা গ্লাসটি সাথে সাথে ধুয়ে ফেলুন", "☕"));
        CATALOG.add(new Suggestion(31, Category.HOME, "Air Out the Room", "ঘরের জানালা খুলুন", "Let stale air out and fresh breeze in", "জানালা খুলে ঘরে স্নিগ্ধ আলো-বাতাস প্রবেশ করতে দিন", "🌤️"));
        CATALOG.add(new Suggestion(32, Category.HOME, "Throw Trash Away", "ময়লা ঝুড়িতে ফেলুন", "Empty paper scraps into the bin", "ঘরের জমে থাকা অপ্রয়োজনীয় কাগজ বিনে ফেলুন", "🗑️"));

        // --- CREATIVE (33-40) ---
        CATALOG.add(new Suggestion(33, Category.CREATIVE, "Doodle a Mandala", "ছোট ডুডল আঁকুন", "Draw simple lines on blank paper", "একটি সাদাকাগজে দাগ টেনে কোনো জ্যামিতিক নকশা আঁকুন", "🎨"));
        CATALOG.add(new Suggestion(34, Category.CREATIVE, "Write 4 Lines of Poetry", "চার চরণের কবিতা", "Rhyme or unrhymed, let words flow", "মনের আবেগ প্রকাশ করে চারটি লাইন লিখে ফেলুন", "📝"));
        CATALOG.add(new Suggestion(35, Category.CREATIVE, "Origami Fold", "কাগজের তৈরি শিল্প", "Fold a simple paper crane or boat", "কাগজ দিয়ে ছোট একটি নৌকা বা বিমান বানিয়ে দেখুন", "✈️"));
        CATALOG.add(new Suggestion(36, Category.CREATIVE, "Hum a Melody", "গুনগুন করে সুর ভাঁজুন", "Hum your favorite peaceful tune", "পছন্দের কোনো গানের মিষ্টি সুর গুনগুন করুন", "🎵"));
        CATALOG.add(new Suggestion(37, Category.CREATIVE, "Daydream a Story", "একটি কাল্পনিক গল্প ভাবুন", "Imagine a peaceful journey across the sea", "সমুদ্র বা পাহাড়ের মাঝে কাটানো কোনো দিন কল্পনা করুন", "⛵"));
        CATALOG.add(new Suggestion(38, Category.CREATIVE, "Practice Handwriting", "হাতের লেখা সুন্দর করুন", "Write one paragraph with deliberate calligraphy", "ধীরে ধীরে মুক্তোর মতো অক্ষরে একটি অনুচ্ছেদ লিখুন", "✒️"));
        CATALOG.add(new Suggestion(39, Category.CREATIVE, "Plan Tomorrow's Goal", "আগামীকালের লক্ষ্য নির্ধারণ", "List the single most critical task for tomorrow", "আগামীকালের সবচেয়ে জরুরি কাজটি ঠিক করে রাখুন", "🎯"));
        CATALOG.add(new Suggestion(40, Category.CREATIVE, "Invent a Recipe Idea", "একটি নতুন খাবারের আইডিয়া", "Think of a healthy snack combination", "ঘরে থাকা উপকরণ দিয়ে একটি স্বাস্থ্যকর নাশতার কথা ভাবুন", "🥗"));
    }

    public static Suggestion getRotatedSuggestion(Context context, SealPreferences prefs) {
        long now = System.currentTimeMillis();
        long nextRotate = prefs.getSuggestionRotateTime();
        int currentId = prefs.getCurrentSuggestionId();

        if (currentId == 0 || now >= nextRotate) {
            Random rand = new Random();
            int newIdx = rand.nextInt(CATALOG.size());
            Suggestion s = CATALOG.get(newIdx);
            prefs.setCurrentSuggestionId(s.id);
            prefs.setSuggestionRotateTime(now + (10 * 60 * 1000L)); // Rotate every 10 min
            return s;
        }

        for (Suggestion s : CATALOG) {
            if (s.id == currentId) return s;
        }
        return CATALOG.get(0);
    }

    public static Suggestion getNextSuggestion(SealPreferences prefs) {
        int currentId = prefs.getCurrentSuggestionId();
        int nextIdx = (currentId % CATALOG.size());
        Suggestion next = CATALOG.get(nextIdx);
        prefs.setCurrentSuggestionId(next.id);
        prefs.setSuggestionRotateTime(System.currentTimeMillis() + (10 * 60 * 1000L));
        return next;
    }
}
