#!/bin/bash
echo "✅ بدء التثبيت..."
cd bot
npm install
cd ..
cd admin-panel
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd ..
mkdir -p data
cp deployment/doctors.json.example data/doctors.json
cp bot/.env.example bot/.env
echo "✅ التثبيت اكتمل! أدخل:"
echo "sudo cp deployment/medical-bot.service /etc/systemd/system/"
echo "sudo systemctl start medical-bot"