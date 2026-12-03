CREATE TABLE public.mk_employees (
  phone text PRIMARY KEY CHECK (phone ~ '^7[0-9]{10}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  active boolean NOT NULL DEFAULT true,
  created_by_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.mk_employees TO service_role;
ALTER TABLE public.mk_employees ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.mk_employee_roles (
  employee_phone text PRIMARY KEY REFERENCES public.mk_employees(phone) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('engineer'))
);
GRANT ALL ON public.mk_employee_roles TO service_role;
ALTER TABLE public.mk_employee_roles ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.mk_employees IS 'Private staff enrollment; access only via server-verified owner session, no browser grants.';
COMMENT ON TABLE public.mk_employee_roles IS 'Server-managed staff roles, separate from employee profile fields.';