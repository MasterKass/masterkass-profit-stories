CREATE FUNCTION public.mk_register_engineer(p_phone text, p_name text, p_created_by_phone text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO public.mk_employees(phone, name, created_by_phone) VALUES (p_phone, p_name, p_created_by_phone);
  INSERT INTO public.mk_employee_roles(employee_phone, role) VALUES (p_phone, 'engineer');
END;
$$;
REVOKE ALL ON FUNCTION public.mk_register_engineer(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mk_register_engineer(text, text, text) TO service_role;