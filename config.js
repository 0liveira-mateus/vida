// Supabase do Vida (projeto "vida", região São Paulo).
// Só a URL e a chave "anon / public" (feita pra ficar no navegador; a segurança vem das regras RLS).
// NUNCA coloque a chave service_role aqui. Ela fica só no n8n.
window.VIDA_CONFIG = {
  supabaseUrl: "https://onmcilyakoosuwduzens.supabase.co",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ubWNpbHlha29vc3V3ZHV6ZW5zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2Njg3MzksImV4cCI6MjExMzI0NDczOX0.L1xA9C_a2SBAzyDa-IjUh0776HMKDjtam4IAQExvSDs",
  // agendas do Google renovadas pela função "agenda" do Supabase (ligar só depois de publicar a função)
  agendaAuto: false,
  // chave PÚBLICA das notificações (a privada fica só no PC, em cofre/push.txt)
  pushPublica: "BMblje7DTdJytPIDiGjf9KU9Dx991nto8tpiz-5Y_VNU9vHeDdwSnT9BVN3OCHrEh8zCNkPqMKy3EMvzv2zkDlY"
};
