-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)

-- Generations table (stores user's title generation history)
CREATE TABLE generations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    url TEXT NOT NULL,
    tone TEXT,
    language TEXT,
    data JSONB,
    total_titles INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE generations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own generations" ON generations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own generations" ON generations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own generations" ON generations FOR DELETE USING (auth.uid() = user_id);

-- Title snapshots table (tracks how page titles change over time)
CREATE TABLE title_snapshots (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    url TEXT NOT NULL,
    page_title TEXT,
    meta_description TEXT,
    checked_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE title_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own snapshots" ON title_snapshots FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own snapshots" ON title_snapshots FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Indexes for performance
CREATE INDEX idx_generations_user_id ON generations(user_id);
CREATE INDEX idx_generations_created_at ON generations(created_at DESC);
CREATE INDEX idx_snapshots_user_id ON title_snapshots(user_id);
CREATE INDEX idx_snapshots_url ON title_snapshots(url);
