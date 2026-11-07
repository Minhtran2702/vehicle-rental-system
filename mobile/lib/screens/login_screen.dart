import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

/// Màn hình đăng nhập (chạy được với dữ liệu giả: user@vrs.local / 123456).
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _loading = false;
  bool _hide = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() { _loading = true; _error = null; });
    try {
      final u = await context.read<AuthProvider>().login(_email.text.trim(), _password.text);
      if (!mounted) return;
      context.go(u.isAdmin ? '/admin' : '/');
    } catch (e) {
      setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
            child: Form(
              key: _form,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Image.asset('assets/images/logo.png', height: 84),
                  ),
                  const SizedBox(height: 28),
                  const Text('Welcome back', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: AppColors.ink)),
                  const SizedBox(height: 6),
                  const Text('Sign in to book cars and manage your vehicles.', style: TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 24),
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.email_outlined)),
                    validator: (v) => (v == null || !v.contains('@')) ? 'Invalid email' : null,
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _password,
                    obscureText: _hide,
                    decoration: InputDecoration(
                      labelText: 'Password',
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(
                        icon: Icon(_hide ? Icons.visibility_off_outlined : Icons.visibility_outlined),
                        onPressed: () => setState(() => _hide = !_hide),
                      ),
                    ),
                    validator: (v) => (v == null || v.isEmpty) ? 'Please enter your password' : null,
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 12),
                    Text(_error!, style: const TextStyle(color: AppColors.danger)),
                  ],
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton(onPressed: () => context.go('/forgot-password'), child: const Text('Forgot password?')),
                  ),
                  const SizedBox(height: 6),
                  ElevatedButton(
                    onPressed: _loading ? null : _submit,
                    child: _loading
                        ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Text('Sign in'),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text('Don\'t have an account?', style: TextStyle(color: AppColors.muted)),
                      TextButton(onPressed: () => context.go('/register'), child: const Text('Sign up')),
                    ],
                  ),
                  Center(
                    child: TextButton(onPressed: () => context.go('/'), child: const Text('Browse cars without signing in')),
                  ),
                  const SizedBox(height: 12),
                  Row(children: const [
                    Expanded(child: Divider()),
                    Padding(padding: EdgeInsets.symmetric(horizontal: 12), child: Text('or sign in with', style: TextStyle(color: AppColors.muted, fontSize: 12))),
                    Expanded(child: Divider()),
                  ]),
                  const SizedBox(height: 12),
                  Row(children: [
                    Expanded(child: _socialButton('Facebook', const Color(0xFF1877F2), 'f')),
                    const SizedBox(width: 12),
                    Expanded(child: _socialButton('Google', const Color(0xFFEA4335), 'G')),
                  ]),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _socialButton(String name, Color color, String ch) {
    return OutlinedButton(
      onPressed: () => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Sign in with ${name} is coming soon'))),
      style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
      child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        CircleAvatar(radius: 10, backgroundColor: color, child: Text(ch, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold))),
        const SizedBox(width: 8),
        Text(name),
      ]),
    );
  }
}
