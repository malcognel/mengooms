var SUPABASE_URL = 'https://vwwmapknmwooekozlets.supabase.co';
var SUPABASE_ANON_KEY = '<REDACTED_SUPABASE_ANON_KEY>';

// supabase-js UMD exposes window.supabase with createClient
window.sb = self.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
