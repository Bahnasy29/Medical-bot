# دليل تنصيب نظام الحجز الطبي

## 1. شراء السيرفر (يدفعه العميل مباشرة)
- اذهب إلى: https://www.ionos.com/vps 
- اختر "VPS Linux L" (3.5$ شهرياً)
- في صفحة الدفع، اختر "Fawry" للدفع كاش في مصر
- السعر: 105 جنيه مصري شهرياً (يدفعه العميل مباشرة لـ Ionos)

## 2. تثبيت النظام (3 أوامر فقط)
```bash
git clone https://github.com/yourusername/whatsapp-medical-bot.git 
cd whatsapp-medical-bot
sudo chmod +x deployment/start.sh && deployment/start.sh
```

## 3. تشغيل الخدمة
بعد انتهاء التثبيت، قم بتشغيل الخدمة باستخدام الأوامر التالية:
```bash
sudo cp deployment/medical-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start medical-bot
sudo systemctl enable medical-bot
```

## 4. إعداد الملف الشخصي (.env)
- انسخ محتوى ملف `bot/.env.example` إلى ملف جديد باسم `bot/.env`
- عدل متغيرات البيئة حسب احتياجاتك:
  - `WHATSAPP_GROUP_LINK`: رابط مجموعة الواتساب الخاصة بك
  - `ADMIN_PASSWORD`: كلمة المرور للوحة التحكم

## 5. تهيئة لوحة التحكم
- افتح المتصفح وانتقل إلى: `http://your-server-ip/admin`
- سجل الدخول باستخدام كلمة المرور التي حددتها في `.env`
- استمتع بإدارة الأطباء والمواعيد من لوحة التحكم

## 6. استخدام البوت
- قم بمسح رمز QR الذي يظهر عند تشغيل البوت
- أرسل "مساعدة" أو "حجز" إلى البوت على الواتساب لبدء استخدامه