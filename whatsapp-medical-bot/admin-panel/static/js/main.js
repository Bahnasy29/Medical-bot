// Doctors data array (will be populated from server)
let doctorsData = [];

// Patients data array (will be populated from server)
let patientsData = [];

// Load doctors on page load
document.addEventListener('DOMContentLoaded', function() {
    loadDoctors();
    loadPatients();
    
    // Add event listeners
    document.getElementById('add-doctor-form').addEventListener('submit', addDoctor);
    document.getElementById('save-changes-btn').addEventListener('click', saveChanges);
});

// Load doctors from server
function loadDoctors() {
    fetch('/api/doctors')
        .then(response => response.json())
        .then(data => {
            doctorsData = data;
            renderDoctorsTable();
        })
        .catch(error => {
            console.error('Error loading doctors:', error);
            alert('حدث خطأ أثناء تحميل بيانات الأطباء');
        });
}

// Load patients from server
function loadPatients() {
    fetch('/api/patients')
        .then(response => response.json())
        .then(data => {
            patientsData = data;
            renderPatientsTable();
        })
        .catch(error => {
            console.error('Error loading patients:', error);
            alert('حدث خطأ أثناء تحميل بيانات الحجوزات');
        });
}

// Render doctors table
function renderDoctorsTable() {
    const tbody = document.getElementById('doctors-tbody');
    tbody.innerHTML = '';
    
    doctorsData.forEach(doctor => {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td>${doctor.id}</td>
            <td><input type="text" class="form-control" value="${doctor.name}" data-field="name" data-id="${doctor.id}"></td>
            <td><input type="text" class="form-control" value="${doctor.specialty}" data-field="specialty" data-id="${doctor.id}"></td>
            <td><input type="text" class="form-control" value="${doctor.workDays}" data-field="workDays" data-id="${doctor.id}"></td>
            <td><input type="text" class="form-control" value="${doctor.schedule}" data-field="schedule" data-id="${doctor.id}"></td>
            <td>
                <button class="btn btn-danger btn-sm" onclick="deleteDoctor(${doctor.id})">حذف</button>
            </td>
        `;
        
        tbody.appendChild(row);
    });
}

// Render patients table
function renderPatientsTable() {
    const tbody = document.getElementById('patients-tbody');
    tbody.innerHTML = '';
    
    patientsData.forEach(patient => {
        const row = document.createElement('tr');
        
        row.innerHTML = `
            <td>${patient['رقم الحجز'] || ''}</td>
            <td>${patient['اسم المريض'] || ''}</td>
            <td>${patient['رقم الهاتف'] || ''}</td>
            <td>${patient['اسم الطبيب'] || ''}</td>
            <td>${patient['التخصص'] || ''}</td>
            <td>${patient['نوع الكشف'] || ''}</td>
            <td>${patient['نوع الحجز'] || ''}</td>
            <td>${patient['السعر'] || ''}</td>
            <td>${patient['تاريخ الحجز'] || ''}</td>
        `;
        
        tbody.appendChild(row);
    });
}

// Add a new doctor
function addDoctor(event) {
    event.preventDefault();
    
    const name = document.getElementById('doctor-name').value;
    const specialty = document.getElementById('doctor-specialty').value;
    const workDays = document.getElementById('doctor-workdays').value;
    const schedule = document.getElementById('doctor-schedule').value;
    
    if (!name || !specialty || !workDays || !schedule) {
        alert('يرجى ملء جميع الحقول');
        return;
    }
    
    fetch('/api/doctor', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            name: name,
            specialty: specialty,
            workDays: workDays,
            schedule: schedule
        })
    })
    .then(response => response.json())
    .then(data => {
        // Add the new doctor to our local array
        doctorsData.push(data);
        renderDoctorsTable();
        
        // Reset the form
        document.getElementById('add-doctor-form').reset();
        
        alert('تم إضافة الطبيب بنجاح');
    })
    .catch(error => {
        console.error('Error adding doctor:', error);
        alert('حدث خطأ أثناء إضافة الطبيب');
    });
}

// Delete a doctor
function deleteDoctor(id) {
    if (confirm('هل أنت متأكد من حذف هذا الطبيب؟')) {
        fetch(`/api/doctor/${id}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            // Remove the doctor from our local array
            doctorsData = doctorsData.filter(doctor => doctor.id !== id);
            renderDoctorsTable();
            
            alert('تم حذف الطبيب بنجاح');
        })
        .catch(error => {
            console.error('Error deleting doctor:', error);
            alert('حدث خطأ أثناء حذف الطبيب');
        });
    }
}

// Save all changes to doctors
function saveChanges() {
    // Get updated values from the input fields
    const inputs = document.querySelectorAll('#doctors-tbody input');
    
    inputs.forEach(input => {
        const id = parseInt(input.getAttribute('data-id'));
        const field = input.getAttribute('data-field');
        const value = input.value;
        
        // Find the doctor in our array and update the field
        const doctorIndex = doctorsData.findIndex(doctor => doctor.id === id);
        if (doctorIndex !== -1) {
            doctorsData[doctorIndex][field] = value;
        }
    });
    
    // Send the updated array to the server
    fetch('/api/doctors', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(doctorsData)
    })
    .then(response => response.json())
    .then(data => {
        alert('تم حفظ التغييرات بنجاح');
    })
    .catch(error => {
        console.error('Error saving changes:', error);
        alert('حدث خطأ أثناء حفظ التغييرات');
    });
}