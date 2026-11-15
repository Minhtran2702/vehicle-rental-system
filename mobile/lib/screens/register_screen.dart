import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../auth/email_otp.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

/// Đăng ký 2 bước: (1) nhập thông tin → (2) nhập mã xác minh gửi về email.
/// Định dạng email: có tên miền và đuôi phổ biến (khớp với Back-end).
final _emailRe = RegExp(
  r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.(com|net|org|edu|gov|info|biz|io|co|me|dev|app|xyz|vn|us|uk|jp|kr|cn|fr|de|au|ca|sg|th|tw|hk|in|ru)$',
  caseSensitive: false,
);

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _form = GlobalKey<FormState>();
  final _otpForm = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _dob = TextEditingController(); // hiển thị dd/MM/yyyy
  String _dobValue = ''; // gửi lên server dạng yyyy-MM-dd
  final _otp = TextEditingController();

  int _step = 0; // 0 = nhập thông tin, 1 = nhập mã OTP
  bool _loading = false;
  bool _hide = true;
  bool _hideConfirm = true;
  String? _error;
  String? _emailError; // báo trùng email (từ server)
  String? _phoneError; // báo trùng số điện thoại (từ server)

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    _dob.dispose();
    _otp.dispose();
    super.dispose();
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final latest = DateTime(now.year - 18, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: _dobValue.isEmpty ? latest : DateTime.parse(_dobValue),
      firstDate: DateTime(1940),
      lastDate: latest,
      helpText: 'Select date of birth',
    );
    if (picked == null) return;
    String two(int n) => n.toString().padLeft(2, '0');
    setState(() {
      _dobValue = '${picked.year}-${two(picked.month)}-${two(picked.day)}';
      _dob.text = '${two(picked.day)}/${two(picked.month)}/${picked.year}';
    });
  }

  // Bước 1: kiểm tra form rồi gửi mã OTP
  Future<void> _sendOtp() async {
    if (!_form.currentState!.validate()) return;
    setState(() { _loading = true; _error = null; _emailError = null; _phoneError = null; });
    try {
      await context.read<AuthProvider>().checkAvailable(
        email: _email.text.trim(),
        phone: _phone.text.trim(),
      );
      if (!mounted) return;
      await EmailOtp.send(_email.text.trim());
      if (!mounted) return;
      setState(() => _step = 1);
    } on DuplicateFieldsException catch (e) {
      // Trùng ô nào báo ngay dưới ô đó, chưa gửi mã
      if (mounted) setState(() { _emailError = e.emailError; _phoneError = e.phoneError; });
    } catch (e) {
      final msg = errorMessage(e);
      if (mounted) {
        setState(() => _error = msg);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: AppColors.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  // Bước 2: kiểm tra mã OTP, đúng thì mới tạo tài khoản
  Future<void> _verifyAndRegister() async {
    if (!_otpForm.currentState!.validate()) return;
    setState(() { _loading = true; _error = null; });
    try {
      final ok = await EmailOtp.verify(_otp.text.trim());
      if (!ok) throw Exception('Verification code is incorrect');
      if (!mounted) return;
      await context.read<AuthProvider>().register(
        fullName: _name.text.trim(),
        email: _email.text.trim(),
        phone: _phone.text.trim(),
        password: _password.text,
        dateOfBirth: _dobValue,
        otpProof: EmailOtp.otpProof,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Registration successful, please sign in')));
      context.go('/login');
    } catch (e) {
      final msg = errorMessage(e);
      if (mounted) {  
        setState(() => _error = msg);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: AppColors.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Sign up')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: _step == 0 ? _buildInfoStep() : _buildOtpStep(),
        ),
      ),
    );
  }

  Widget _buildInfoStep() {
    return Form(
      key: _form,
      child: Column(
        children: [
          TextFormField(
            controller: _name,
            decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline)),
            validator: (v) => (v == null || v.trim().isEmpty) ? 'Please enter your full name' : null,
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            onChanged: (_) { if (_emailError != null) setState(() => _emailError = null); },
            decoration: InputDecoration(labelText: 'Email', prefixIcon: const Icon(Icons.email_outlined), errorText: _emailError),
            validator: (v) => _emailRe.hasMatch((v ?? '').trim()) ? null : 'Invalid email (for example: name@gmail.com)',
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            onChanged: (_) { if (_phoneError != null) setState(() => _phoneError = null); },
            decoration: InputDecoration(labelText: 'Phone number', prefixIcon: const Icon(Icons.phone_outlined), errorText: _phoneError),
            validator: (v) => RegExp(r'^(03|05|07|08|09)\d{8}$').hasMatch(v?.trim() ?? '') ? null : 'Phone number must have 10 digits',
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _dob,
            readOnly: true,
            onTap: _pickDob,
            decoration: const InputDecoration(labelText: 'Date of birth (must be 18 or older)', prefixIcon: Icon(Icons.cake_outlined), suffixIcon: Icon(Icons.calendar_month_outlined)),
            validator: (v) => _dobValue.isEmpty ? 'Please select your date of birth' : null,
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _password,
            obscureText: _hide,
            decoration: InputDecoration(
              labelText: 'Password',
              prefixIcon: const Icon(Icons.lock_outline),
              suffixIcon: IconButton(icon: Icon(_hide ? Icons.visibility_off : Icons.visibility), onPressed: () => setState(() => _hide = !_hide)),
            ),
            validator: (v) {
              final p = v ?? '';
              if (p.length < 8 || p.length > 72) return 'Password must be 8 to 72 characters';
              if (!RegExp(r'[A-Za-z]').hasMatch(p) || !RegExp(r'\d').hasMatch(p)) return 'Password must contain both letters and digits';
              return null;
            },
          ),
          const SizedBox(height: 14),
          TextFormField(
            controller: _confirm,
            obscureText: _hideConfirm,
            decoration: InputDecoration(
              labelText: 'Confirm password',
              prefixIcon: const Icon(Icons.lock_outline),
              suffixIcon: IconButton(icon: Icon(_hideConfirm ? Icons.visibility_off : Icons.visibility), onPressed: () => setState(() => _hideConfirm = !_hideConfirm)),
            ),
            validator: (v) => v != _password.text ? 'Passwords do not match' : null,
          ),
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _loading ? null : _sendOtp,
            child: _loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('Send verification code'),
          ),
          TextButton(onPressed: () => context.go('/login'), child: const Text('Already have an account? Sign in')),
        ],
      ),
    );
  }

  Widget _buildOtpStep() {
    return Form(
      key: _otpForm,
      child: Column(
        children: [
          const Icon(Icons.mark_email_read_outlined, size: 56, color: AppColors.brand),
          const SizedBox(height: 12),
          Text('Verification code sent to ${_email.text.trim()}', textAlign: TextAlign.center),
          const SizedBox(height: 16),
          TextFormField(
            controller: _otp,
            keyboardType: TextInputType.number,
            maxLength: 6,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 24, letterSpacing: 8),
            decoration: const InputDecoration(counterText: ''),
            validator: (v) => (v == null || v.trim().length != 6) ? 'Enter the 6-digit code' : null,
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: AppColors.danger)),
          ],
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _loading ? null : _verifyAndRegister,
            child: _loading
                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Text('Confirm and sign up'),
          ),
          TextButton(
            onPressed: _loading ? null : () => setState(() { _step = 0; _error = null; _otp.clear(); }),
            child: const Text('Go back and edit details'),
          ),
        ],
      ),
    );
  }
}