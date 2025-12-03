const { default: makeWASocket, useSingleFileAuthState, DisconnectReason, fetchLatestBaileysVersion, generateForwardMessageContent, prepareWAMessageMedia, generateWAMessageFromContent, generateMessageID, downloadContentFromMessage, makeInMemoryStore, jidDecode, proto } = require('@whiskeysockets/baileys')
const { state, saveState } = useSingleFileAuthState('./bot_session.json')
const { Boom } = require('@hapi/boom')
const fs = require('fs')
const path = require('path')
const XLSX = require('xlsx')
const dotenv = require('dotenv')
const pino = require('pino')

dotenv.config()

// Logger
const logger = pino({ level: 'debug' })

// Booking counter
let bookingCounter = 1001

// Load doctors data
function loadDoctors() {
    const doctorsPath = path.join(__dirname, '..', 'data', 'doctors.json')
    if (fs.existsSync(doctorsPath)) {
        return JSON.parse(fs.readFileSync(doctorsPath, 'utf-8'))
    }
    return []
}

// Generate unique booking ID
function generateBookingId() {
    const id = `BK${bookingCounter}`
    bookingCounter++
    return id
}

// Calculate price based on visit type and booking type
function calculatePrice(visitType, bookingType) {
    let basePrice = visitType === 'جديد' ? 200 : 100
    if (bookingType === 'اونلاين') {
        basePrice = basePrice * 0.75 // 25% discount for online
    }
    return basePrice
}

// Save patient data to Excel
function savePatientData(bookingData) {
    const filePath = path.join(__dirname, '..', 'data', 'patients.xlsx')
    
    // Create workbook
    let workbook
    if (fs.existsSync(filePath)) {
        workbook = XLSX.readFile(filePath)
    } else {
        workbook = XLSX.utils.book_new()
        // Create headers if file doesn't exist
        const headers = ['رقم الحجز', 'اسم المريض', 'رقم الهاتف', 'اسم الطبيب', 'التخصص', 'أيام العمل', 'المواعيد', 'نوع الكشف', 'نوع الحجز', 'السعر', 'تاريخ الحجز']
        const worksheet = XLSX.utils.aoa_to_sheet([headers])
        XLSX.utils.book_append_sheet(workbook, worksheet, 'الحجوزات')
    }
    
    // Get the sheet
    const worksheet = workbook.Sheets['الحجوزات']
    
    // Add the new booking data
    const newRecord = [
        bookingData.bookingId,
        bookingData.patientName,
        bookingData.phoneNumber,
        bookingData.doctorName,
        bookingData.specialty,
        bookingData.workDays,
        bookingData.schedule,
        bookingData.visitType,
        bookingData.bookingType,
        bookingData.price,
        bookingData.bookingDate
    ]
    
    // Find the next available row
    const range = XLSX.utils.decode_range(worksheet['!ref'])
    const newRow = range.e.r + 1
    
    // Add data to the worksheet
    for (let i = 0; i < newRecord.length; i++) {
        const cellAddress = XLSX.utils.encode_cell({ r: newRow, c: i })
        worksheet[cellAddress] = { v: newRecord[i] }
    }
    
    // Update range
    worksheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: newRow, c: newRecord.length - 1 } })
    
    // Write the file
    XLSX.writeFile(workbook, filePath)
}

// Main bot function
async function startBot() {
    const { version, isLatest } = await fetchLatestBaileysVersion()
    console.log(`Using Baileys v${version}, isLatest: ${isLatest}`)

    const sock = makeWASocket({
        version,
        logger,
        auth: state,
        printQRInTerminal: true,
    })

    sock.ev.process(async (events) => {
        if (events['connection.update']) {
            const update = events['connection.update']
            const { connection, lastDisconnect } = update
            if (connection === 'close') {
                const shouldReconnect = new Boom(lastDisconnect?.error)?.output.statusCode !== DisconnectReason.loggedOut
                console.log('connection closed due to ', lastDisconnect?.error, ', reconnecting ', shouldReconnect)
                if (shouldReconnect) {
                    startBot()
                }
            }
            
            if (connection === 'open') {
                console.log('✅ البوت يعمل! | لوحة التحكم: http://localhost:5000/admin')
            }
        }

        // Credentials updated
        if (events['creds.update']) {
            await saveState()
        }

        // New message received
        if (events['messages.upsert']) {
            const { messages } = events['messages.upsert']
            const message = messages[0]
            
            // Skip if it's not a text message or it's from a status broadcast
            if (message.message || message.key.fromMe) {
                const from = message.key.remoteJid
                const body = (message.message?.conversation || 
                             message.message?.extendedTextMessage?.text || 
                             '').toString().toLowerCase().trim()
                
                // Get sender's phone number
                const senderNumber = message.key.remoteJid.split('@')[0]
                
                // Handle different commands
                if (body === 'help' || body === 'مساعدة') {
                    const doctors = loadDoctors()
                    let response = '🤖 *نظام الحجز الطبي*\n\n'
                    response += 'أرسل أي من الأوامر التالية:\n\n'
                    response += '• *حجز* - لحجز موعد جديد\n'
                    response += '• *الأطباء* - لعرض الأطباء المتاحين\n'
                    response += '• *حجز جديد* - لحجز كشف جديد\n'
                    response += '• *متابعة* - لحجز متابعة\n'
                    
                    if (doctors.length > 0) {
                        response += '\n*الأطباء المتاحون:*'
                        doctors.forEach(doctor => {
                            response += `\n\n${doctor.name} - ${doctor.specialty}\n`
                            response += `أيام العمل: ${doctor.workDays}\n`
                            response += `المواعيد: ${doctor.schedule}`
                        })
                    } else {
                        response += '\n❌ لا يوجد أطباء مسجلين حالياً'
                    }
                    
                    await sock.sendMessage(from, { text: response })
                }
                
                else if (body === 'الأطباء' || body === 'اطباء') {
                    const doctors = loadDoctors()
                    let response = '🏥 *قائمة الأطباء المتاحين*\n\n'
                    
                    if (doctors.length > 0) {
                        doctors.forEach(doctor => {
                            response += `*الدكتور:* ${doctor.name}\n`
                            response += `*التخصص:* ${doctor.specialty}\n`
                            response += `*أيام العمل:* ${doctor.workDays}\n`
                            response += `*المواعيد:* ${doctor.schedule}\n\n`
                        })
                    } else {
                        response += '❌ لا يوجد أطباء مسجلين حالياً'
                    }
                    
                    await sock.sendMessage(from, { text: response })
                }
                
                else if (body === 'حجز' || body === 'حجز جديد' || body === 'متابعة') {
                    // We need more information from the user
                    let visitType = 'جديد'
                    if (body === 'متابعة') {
                        visitType = 'متابعة'
                    }
                    
                    const doctors = loadDoctors()
                    if (doctors.length === 0) {
                        await sock.sendMessage(from, { text: '❌ لا يوجد أطباء مسجلين حالياً' })
                        return
                    }
                    
                    // Ask for doctor selection
                    let response = `*نوع الكشف:* ${visitType}\n\n`
                    response += 'يرجى اختيار طبيب من القائمة التالية:\n\n'
                    
                    doctors.forEach((doctor, index) => {
                        response += `${index + 1}. ${doctor.name} - ${doctor.specialty}\n`
                        response += `   أيام العمل: ${doctor.workDays}\n`
                        response += `   المواعيد: ${doctor.schedule}\n\n`
                    })
                    
                    response += 'أرسل رقم الطبيب المطلوب'
                    
                    // Store the context for this user
                    if (!global.userContext) global.userContext = {}
                    global.userContext[senderNumber] = {
                        step: 'selecting_doctor',
                        visitType: visitType,
                        doctors: doctors
                    }
                    
                    await sock.sendMessage(from, { text: response })
                }
                
                // Handle doctor selection
                else if (global.userContext && global.userContext[senderNumber] && global.userContext[senderNumber].step === 'selecting_doctor') {
                    const context = global.userContext[senderNumber]
                    const doctorIndex = parseInt(body) - 1
                    
                    if (isNaN(doctorIndex) || doctorIndex < 0 || doctorIndex >= context.doctors.length) {
                        await sock.sendMessage(from, { text: '❌ رقم غير صحيح، يرجى اختيار رقم من القائمة' })
                        return
                    }
                    
                    const selectedDoctor = context.doctors[doctorIndex]
                    
                    // Ask for booking type
                    let response = `*الدكتور المختار:* ${selectedDoctor.name}\n`
                    response += `*التخصص:* ${selectedDoctor.specialty}\n\n`
                    response += 'يرجى اختيار نوع الحجز:\n'
                    response += '1. حضوري\n2. اونلاين\n\n'
                    response += 'أرسل 1 أو 2'
                    
                    context.step = 'selecting_booking_type'
                    context.selectedDoctor = selectedDoctor
                    
                    await sock.sendMessage(from, { text: response })
                }
                
                // Handle booking type selection
                else if (global.userContext && global.userContext[senderNumber] && global.userContext[senderNumber].step === 'selecting_booking_type') {
                    const context = global.userContext[senderNumber]
                    let bookingType = ''
                    
                    if (body === '1') {
                        bookingType = 'حضوري'
                    } else if (body === '2') {
                        bookingType = 'اونلاين'
                    } else {
                        await sock.sendMessage(from, { text: '❌ يرجى إرسال 1 لحجز حضوري أو 2 لحجز اونلاين' })
                        return
                    }
                    
                    // Calculate price
                    const price = calculatePrice(context.visitType, bookingType)
                    
                    // Ask for patient name
                    let response = `*نوع الكشف:* ${context.visitType}\n`
                    response += `*الدكتور:* ${context.selectedDoctor.name}\n`
                    response += `*نوع الحجز:* ${bookingType}\n`
                    response += `*السعر:* ${price} جنيه\n\n`
                    response += 'يرجى إرسال اسم المريض'
                    
                    context.step = 'entering_name'
                    context.bookingType = bookingType
                    context.price = price
                    
                    await sock.sendMessage(from, { text: response })
                }
                
                // Handle patient name input
                else if (global.userContext && global.userContext[senderNumber] && global.userContext[senderNumber].step === 'entering_name') {
                    const context = global.userContext[senderNumber]
                    
                    // Save booking data
                    const bookingId = generateBookingId()
                    const bookingDate = new Date().toLocaleDateString('ar-EG')
                    
                    const bookingData = {
                        bookingId: bookingId,
                        patientName: body,
                        phoneNumber: senderNumber,
                        doctorName: context.selectedDoctor.name,
                        specialty: context.selectedDoctor.specialty,
                        workDays: context.selectedDoctor.workDays,
                        schedule: context.selectedDoctor.schedule,
                        visitType: context.visitType,
                        bookingType: context.bookingType,
                        price: context.price,
                        bookingDate: bookingDate
                    }
                    
                    // Save to Excel
                    savePatientData(bookingData)
                    
                    // Send confirmation message
                    let response = `✅ *تم الحجز بنجاح!*\n\n`
                    response += `*رقم الحجز:* ${bookingId}\n`
                    response += `*اسم المريض:* ${bookingData.patientName}\n`
                    response += `*الدكتور:* ${bookingData.doctorName}\n`
                    response += `*التخصص:* ${bookingData.specialty}\n`
                    response += `*نوع الكشف:* ${bookingData.visitType}\n`
                    response += `*نوع الحجز:* ${bookingData.bookingType}\n`
                    response += `*السعر:* ${bookingData.price} جنيه\n`
                    response += `*تاريخ الحجز:* ${bookingData.bookingDate}\n\n`
                    
                    if (process.env.WHATSAPP_GROUP_LINK) {
                        response += `🔗 *رابط المجموعة:* ${process.env.WHATSAPP_GROUP_LINK}`
                    }
                    
                    await sock.sendMessage(from, { text: response })
                    
                    // Clear user context
                    delete global.userContext[senderNumber]
                }
                
                else {
                    // Default response
                    await sock.sendMessage(from, { 
                        text: '🤖 مرحباً! أنا روبوت الحجز الطبي\n\n'
                             + 'للحصول على مساعدة، أرسل:\n'
                             + '- *مساعدة* أو *help* لعرض الأوامر\n'
                             + '- *حجز* لحجز موعد جديد\n'
                             + '- *الأطباء* لعرض الأطباء المتاحين' 
                    })
                }
            }
        }
    })
}

startBot()

module.exports = { startBot }