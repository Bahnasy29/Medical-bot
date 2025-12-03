from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import json
import os
import pandas as pd

app = Flask(__name__)
app.secret_key = 'your_secret_key_here'  # You should change this to a random secret key

# Path to doctors.json file
DOCTORS_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'doctors.json')
# Path to patients.xlsx file
PATIENTS_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'patients.xlsx')

def load_doctors():
    """Load doctors data from JSON file"""
    if os.path.exists(DOCTORS_FILE):
        with open(DOCTORS_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return []

def save_doctors(doctors):
    """Save doctors data to JSON file"""
    with open(DOCTORS_FILE, 'w', encoding='utf-8') as f:
        json.dump(doctors, f, ensure_ascii=False, indent=2)

def load_patients():
    """Load patients data from Excel file"""
    if os.path.exists(PATIENTS_FILE):
        df = pd.read_excel(PATIENTS_FILE, sheet_name='الحجوزات')
        return df.to_dict('records')
    return []

@app.route('/')
def index():
    if 'logged_in' not in session:
        return redirect(url_for('login'))
    return redirect(url_for('admin'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        password = request.form['password']
        # Get admin password from environment variable or default
        admin_password = os.getenv('ADMIN_PASSWORD', 'admin')
        
        if password == admin_password:
            session['logged_in'] = True
            return redirect(url_for('admin'))
        else:
            return render_template('login.html', error='كلمة المرور غير صحيحة')
    
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.pop('logged_in', None)
    return redirect(url_for('login'))

@app.route('/admin')
def admin():
    if 'logged_in' not in session:
        return redirect(url_for('login'))
    return render_template('admin.html')

@app.route('/api/doctors', methods=['GET', 'POST'])
def api_doctors():
    if 'logged_in' not in session:
        return jsonify({'error': 'Not logged in'}), 401
    
    if request.method == 'GET':
        doctors = load_doctors()
        return jsonify(doctors)
    
    elif request.method == 'POST':
        doctors = request.json
        save_doctors(doctors)
        return jsonify({'success': True})

@app.route('/api/patients', methods=['GET'])
def api_patients():
    if 'logged_in' not in session:
        return jsonify({'error': 'Not logged in'}), 401
    
    patients = load_patients()
    return jsonify(patients)

@app.route('/api/doctor', methods=['POST'])
def add_doctor():
    if 'logged_in' not in session:
        return jsonify({'error': 'Not logged in'}), 401
    
    data = request.json
    doctors = load_doctors()
    
    # Generate new ID
    new_id = 1
    if doctors:
        new_id = max([d['id'] for d in doctors]) + 1
    
    new_doctor = {
        'id': new_id,
        'name': data['name'],
        'specialty': data['specialty'],
        'workDays': data['workDays'],
        'schedule': data['schedule']
    }
    
    doctors.append(new_doctor)
    save_doctors(doctors)
    
    return jsonify(new_doctor)

@app.route('/api/doctor/<int:doctor_id>', methods=['DELETE'])
def delete_doctor(doctor_id):
    if 'logged_in' not in session:
        return jsonify({'error': 'Not logged in'}), 401
    
    doctors = load_doctors()
    doctors = [d for d in doctors if d['id'] != doctor_id]
    save_doctors(doctors)
    
    return jsonify({'success': True})

@app.route('/api/doctor/<int:doctor_id>', methods=['PUT'])
def update_doctor(doctor_id):
    if 'logged_in' not in session:
        return jsonify({'error': 'Not logged in'}), 401
    
    data = request.json
    doctors = load_doctors()
    
    for i, doctor in enumerate(doctors):
        if doctor['id'] == doctor_id:
            doctors[i] = {
                'id': doctor_id,
                'name': data['name'],
                'specialty': data['specialty'],
                'workDays': data['workDays'],
                'schedule': data['schedule']
            }
            break
    
    save_doctors(doctors)
    return jsonify(doctors[i])

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)