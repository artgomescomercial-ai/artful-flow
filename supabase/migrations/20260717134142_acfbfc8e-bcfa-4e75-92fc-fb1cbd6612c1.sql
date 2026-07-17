
CREATE TABLE public.art_conversation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.art_conversation_sessions TO authenticated, anon;
GRANT ALL ON public.art_conversation_sessions TO service_role;
ALTER TABLE public.art_conversation_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access art sessions" ON public.art_conversation_sessions FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE public.art_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.art_conversation_sessions(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL,
  saved_to_banco boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.art_conversations TO authenticated, anon;
GRANT ALL ON public.art_conversations TO service_role;
ALTER TABLE public.art_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public full access art conversations" ON public.art_conversations FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX art_conv_session_idx ON public.art_conversations(session_id, created_at);
