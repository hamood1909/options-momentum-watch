# Options Momentum Watch

أنشئ موقعاً احترافياً باسم «مراقب السوق» لمراقبة زخم عقود الخيارات في الأسهم الأمريكية.

المواصفات:

1. واجهة عربية احترافية تدعم الجوال والكمبيوتر، بتصميم داكن.
2. الشاشة الرئيسية تعرض أقوى 5 أسهم من حيث الزخم، مع إمكانية البحث عن بقية الأسهم.
3. لكل سهم نعرض:

* رمز السهم واسمه.
* عدد عقود CALL المتداولة.
* عدد عقود PUT المتداولة.
* تصنيف الزخم لكل ساعة.
* إشارة خضراء ↑ للزخم الصعودي القوي.
* إشارة C للزخم الصعودي المتوسط.
* إشارة P للزخم الهبوطي المتوسط.
* إشارة ↓ حمراء للزخم الهبوطي القوي.

4. تحديث بيانات الزخم كل ساعة أثناء جلسة التداول الأمريكية.
5. سجل تاريخي يسمح بمراجعة زخم كل ساعة والأيام السابقة.
6. في نهاية جلسة التداول يصدر النظام إشارة يومية واحدة توضح هل كان زخم CALL أم PUT هو الغالب، وهل كان قوياً أم متوسطاً.
7. تصميم صفحة تفاصيل لكل سهم تعرض سجل الزخم وعدد العقود خلال ساعات التداول.
8. بناء لوحة تحكم وإعدادات للتنبيهات.
9. تصميم النظام بحيث يمكن ربطه لاحقاً بمصدر بيانات حقيقي لعقود الخيارات، وعدم عرض بيانات تجريبية على أنها بيانات حقيقية.

ابدأ ببناء الموقع والواجهات وقاعدة البيانات بهيكل قابل للتطوير، واجعل تجربة الاستخدام بسيطة وواضحة.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://options-momentum-watch.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/82c034bf-c007-46ab-83c5-3505f65425a6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
