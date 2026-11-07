import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../auth/password_service.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

/// Quên mật khẩu: (1) nhập email nhận mã → (2) nhập mã + mật khẩu mới.
class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _pw = TextEditingController();
  final _pw2 = TextEditingController();
  int _step = 0;
  bool _loading = false;
  bool _hide = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _code.dispose();
    _pw.dispose();
    _pw2.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() { _loading = true; _error = null; });
    try {
      if (_step == 0) {
        await PasswordService.forgot(_email.text.trim());
        if (mounted) setState(() => _step = 1);
      } else {
        await PasswordService.reset(_email.text.trim(), _code.text.trim(), _pw.text);
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Password has been reset, please sign in')));
        context.go('/login');
      }
    } catch (e) {
      if (mounted) setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Forgot password')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _form,
            child: Column(
              children: [
                if (_step == 0) ...[
                  const Text('Enter your registered email and we will send a verification code to your inbox.', style: TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.email_outlined)),
                    validator: (v) => (v == null || !v.contains('@')) ? 'Invalid email' : null,
                  ),
                ] else ...[
                  Text('If ${_email.text.trim()} is registered, a verification code has been sent (valid for 5 minutes).', textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _code,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 24, letterSpacing: 8),
                    decoration: const InputDecoration(counterText: '', labelText: 'Verification code'),
                    validator: (v) => (v == null || v.trim().length != 6) ? 'Enter the 6-digit code' : null,
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _pw,
                    obscureText: _hide,
                    decoration: InputDecoration(
                      labelText: 'New password',
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(icon: Icon(_hide ? Icons.visibility_off : Icons.visibility), onPressed: () => setState(() => _hide = !_hide)),
                    ),
                    validator: validateNewPassword,
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _pw2,
                    obscureText: _hide,
                    decoration: const InputDecoration(labelText: 'Confirm new password', prefixIcon: Icon(Icons.lock_outline)),
                    validator: (v) => v != _pw.text ? 'Passwords do not match' : null,
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(_error!, style: const TextStyle(color: AppColors.danger)),
                ],
                const SizedBox(height: 20),
                ElevatedButton(
                  onPressed: _loading ? null : _submit,
                  child: _loading
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : Text(_step == 0 ? 'Send verification code' : 'Reset password'),
                ),
                TextButton(
                  onPressed: _loading ? null : () { if (_step == 1) { setState(() { _step = 0; _error = null; }); } else { context.go('/login'); } },
                  child: Text(_step == 1 ? 'Change email / resend code' : 'Back to sign in'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
