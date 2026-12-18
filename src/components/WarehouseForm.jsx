import { pptFormErrors } from '../utils/pptFormValidation';
import { BTS_OPTIONAL_FIELDS, pptFieldRequired, pptFormSnapshot } from '../utils/pptFormPolicy';
import { useState, useEffect, useCallback, useRef, useId } from 'react';
import FileUpload from './FileUpload';
import './WarehouseForm.css';
import { clearErrors } from '../utils/errorHandler';
import { useViewport } from '../hooks/useViewport';
import { getMediaFromWarehouse } from '../utils/mediaUtils';
import { phoneState, phoneError, serializePhone } from '../utils/phone';
import { MEASUREMENTS, LAND_TYPES, CANOPY_TYPES, DOCK_PLATFORM_TYPES, FLOORING_TYPES, hydrateMeasurements, serializeMeasurements, measurementError, washroomError } from '../utils/formFields';
import { MeasurementField, PhoneField, WashroomField, VentilationField } from './StructuredFields';
import { WATER_SUPPLY_OPTIONS, waterSupplyToEnum, waterSupplyToLabel } from '../utils/waterSupply';
import { SUITABLE_FOR_OPTIONS } from '../utils/suitableFor';

// ── Tiny helpers ──────────────────────────────────────────────────────────────

const POLLUTION_ZONES = ['Green', 'Yellow', 'Red'];
const OWNER_TYPES = ['Individual', 'Company', '3PL'];
const OWNER_WARMTH_OPTIONS = ['Green', 'Yellow', 'Red'];
const WAREHOUSE_TYPES = ['PEB', 'RCC', 'Shed', 'BTS'];
const STATUS_OPTIONS = ['Under construction', 'Build to suit', 'Ready to move'];
const HANDOVER_TYPE_OPTIONS = ['Fixed', 'Variable'];
const HANDOVER_UNIT_OPTIONS = ['Days', 'Weeks', 'Months'];
const normalizeAvailability = value => (value || '').trim().toLowerCase();
const dateInputValue = value => value ? String(value).slice(0, 10) : '';
const isCalendarDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const todayInIndia = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const suggestedReviewDate = (original, availability) => {
  const before = normalizeAvailability(original?.availability);
  const after = normalizeAvailability(availability);
  if (before === after) return dateInputValue(original?.availabilityLastReviewedOn);
  return ['yes', 'no'].includes(before) && ['yes', 'no'].includes(after) ? todayInIndia() : '';
};

const INDIA_STATE_CITIES = {
  'Andhra Pradesh': ['Alluri Sitharama Raju', 'Anakapalli', 'Anantapur', 'Ananthapuramu', 'Annamayya', 'Bapatla', 'Bhimavaram', 'Chittoor', 'Dr. B. R. Ambedkar Konaseema', 'East Godavari', 'Eluru', 'Guntur', 'Hindupur', 'Kadapa', 'Kakinada', 'Krishna', 'Kurnool', 'Machilipatnam', 'Markapuram', 'Nandyal', 'Nellore', 'NTR', 'Ongole', 'Palnadu', 'Parvathipuram Manyam', 'Polavaram', 'Prakasam', 'Rajahmundry', 'Sri Potti Sriramulu Nellore', 'Sri Sathya Sai', 'Srikakulam', 'Tenali', 'Tirupati', 'Vijayawada', 'Visakhapatnam', 'Vizianagaram', 'West Godavari', 'YSR Kadapa'],
  'Arunachal Pradesh': ['Along', 'Anjaw', 'Bichom', 'Bomdila', 'Changlang', 'Dibang Valley', 'East Kameng', 'East Siang', 'Itanagar', 'Kamle', 'Keyi Panyor', 'Kra Daadi', 'Kurung Kumey', 'Lepa-Rada', 'Lohit', 'Longding', 'Lower Dibang Valley', 'Lower Siang', 'Lower Subansiri', 'Naharlagun', 'Namsai', 'Pakke-Kessang', 'Papum Pare', 'Pasighat', 'Shi-Yomi', 'Siang', 'Tawang', 'Tirap', 'Upper Siang', 'Upper Subansiri', 'West Kameng', 'West Siang', 'Ziro'],
  'Assam': ['Bajali', 'Baksa', 'Barpeta', 'Biswanath', 'Bongaigaon', 'Cachar', 'Charaideo', 'Chirang', 'Darrang', 'Dhemaji', 'Dhubri', 'Dibrugarh', 'Dima Hasao', 'Goalpara', 'Golaghat', 'Guwahati', 'Hailakandi', 'Hojai', 'Jorhat', 'Kamrup', 'Kamrup Metropolitan', 'Karbi Anglong', 'Karimganj', 'Kokrajhar', 'Lakhimpur', 'Majuli', 'Morigaon', 'Nagaon', 'Nalbari', 'Silchar', 'Sivasagar', 'Sonitpur', 'South Salmara-Mankachar', 'Sribhumi', 'Tamulpur', 'Tezpur', 'Tinsukia', 'Udalguri', 'West Karbi Anglong'],
  'Bihar': ['Ara', 'Araria', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bettiah', 'Bhagalpur', 'Bhojpur', 'Bihar Sharif', 'Buxar', 'Chapra', 'Darbhanga', 'East Champaran', 'Gaya', 'Gopalganj', 'Hajipur', 'Jamui', 'Jehanabad', 'Kaimur', 'Katihar', 'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura', 'Madhubani', 'Motihari', 'Munger', 'Muzaffarpur', 'Nalanda', 'Nawada', 'Patna', 'Purnia', 'Rohtas', 'Saharsa', 'Samastipur', 'Saran', 'Sasaram', 'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali', 'West Champaran'],
  'Chhattisgarh': ['Ambikapur', 'Balod', 'Baloda Bazar', 'Balrampur', 'Bastar', 'Bemetara', 'Bhilai', 'Bijapur', 'Bilaspur', 'Dantewada', 'Dhamtari', 'Durg', 'Gariaband', 'Gaurela-Pendra-Marwahi', 'Jagdalpur', 'Janjgir-Champa', 'Jashpur', 'Kabirdham', 'Kanker', 'Kawardha', 'Khairagarh-Chhuikhadan-Gandai', 'Kondagaon', 'Korba', 'Koriya', 'Mahasamund', 'Manendragarh-Chirmiri-Bharatpur', 'Mohla-Manpur-Ambagarh Chowki', 'Mungeli', 'Narayanpur', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Sakti', 'Sarangarh-Bilaigarh', 'Sukma', 'Surajpur', 'Surguja'],
  'Goa': ['Bicholim', 'Calangute', 'Kushavati', 'Mapusa', 'Margao', 'Mormugao', 'North Goa', 'Panaji', 'Ponda', 'Sanquelim', 'South Goa', 'Vasco da Gama'],
  'Gujarat': ['Ahmedabad', 'Amreli', 'Anand', 'Aravalli', 'Banaskantha', 'Bharuch', 'Bhavnagar', 'Botad', 'Chhota Udaipur', 'Dahej', 'Dahod', 'Dang', 'Devbhoomi Dwarka', 'Dwarka', 'Gandhidham', 'Gandhinagar', 'Gir Somnath', 'Halol', 'Jamnagar', 'Junagadh', 'Kheda', 'Kutch', 'Mahisagar', 'Mehsana', 'Morbi', 'Mundra', 'Nadiad', 'Narmada', 'Navsari', 'Panchmahal', 'Patan', 'Porbandar', 'Rajkot', 'Sabarkantha', 'Sanand', 'Surat', 'Surendranagar', 'Tapi', 'Vadodara', 'Valsad'],
  'Haryana': ['Ambala', 'Bahadurgarh', 'Bawal', 'Bhiwani', 'Charkhi Dadri', 'Faridabad', 'Fatehabad', 'Gurugram', 'Hisar', 'Jhajjar', 'Jind', 'Kaithal', 'Karnal', 'Kundli', 'Kurukshetra', 'Mahendragarh', 'Manesar', 'Narnaul', 'Nuh', 'Palwal', 'Panchkula', 'Panipat', 'Rewari', 'Rohtak', 'Sirsa', 'Sonipat', 'Yamunanagar'],
  'Himachal Pradesh': ['Baddi', 'Bilaspur', 'Chamba', 'Dharamshala', 'Hamirpur', 'Kangra', 'Kinnaur', 'Kullu', 'Lahaul and Spiti', 'Mandi', 'Nahan', 'Nalagarh', 'Paonta Sahib', 'Shimla', 'Sirmaur', 'Solan', 'Una'],
  'Jharkhand': ['Bokaro', 'Chaibasa', 'Chatra', 'Chirkunda', 'Deoghar', 'Dhanbad', 'Dumka', 'East Singhbhum', 'Garhwa', 'Giridih', 'Godda', 'Gumla', 'Hazaribagh', 'Jamshedpur', 'Jamtara', 'Khunti', 'Koderma', 'Latehar', 'Lohardaga', 'Medininagar', 'Pakur', 'Palamu', 'Phusro', 'Ramgarh', 'Ranchi', 'Sahebganj', 'Seraikela Kharsawan', 'Simdega', 'West Singhbhum'],
  'Karnataka': ['Bagalkot', 'Ballari', 'Bangalore', 'Belagavi', 'Bidar', 'Chamarajanagar', 'Chikballapur', 'Chikkamagaluru', 'Chitradurga', 'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri', 'Hosapete', 'Hubli', 'Kalaburagi', 'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mangaluru', 'Mysore', 'Raichur', 'Ramanagara', 'Robertsonpet', 'Shivamogga', 'Tumakuru', 'Udupi', 'Uttara Kannada', 'Vijayanagara', 'Vijayapura', 'Yadgir'],
  'Kerala': ['Alappuzha', 'Attingal', 'Ernakulam', 'Idukki', 'Irinjalakuda', 'Kannur', 'Kasaragod', 'Kochi', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Punalur', 'Thiruvananthapuram', 'Thrippunithura', 'Thrissur', 'Wayanad'],
  'Madhya Pradesh': ['Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani', 'Betul', 'Bhind', 'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara', 'Damoh', 'Datia', 'Dewas', 'Dhar', 'Dindori', 'Guna', 'Gwalior', 'Harda', 'Hoshangabad', 'Indore', 'Itarsi', 'Jabalpur', 'Jhabua', 'Katni', 'Khandwa', 'Khargone', 'Maihar', 'Mandla', 'Mandsaur', 'Mauganj', 'Morena', 'Murwara', 'Narmadapuram', 'Narsinghpur', 'Neemuch', 'Niwari', 'Pandhurna', 'Panna', 'Pithampur', 'Raisen', 'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Sehore', 'Seoni', 'Shahdol', 'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi', 'Singrauli', 'Tikamgarh', 'Ujjain', 'Umaria', 'Vidisha'],
  'Maharashtra': ['Ahilyanagar / Ahmednagar', 'Ahmednagar', 'Akola', 'Amravati', 'Beed', 'Bhandara', 'Bhiwandi', 'Buldhana', 'Chandrapur', 'Chhatrapati Sambhajinagar', 'Chhatrapati Sambhajinagar / Aurangabad', 'Dharashiv', 'Dharashiv / Osmanabad', 'Dhule', 'Dombivli', 'Gadchiroli', 'Gondia', 'Hingoli', 'Jalgaon', 'Jalna', 'Kalyan', 'Kolhapur', 'Latur', 'Malegaon', 'Mumbai', 'Mumbai City', 'Mumbai Suburban', 'Nagpur', 'Nanded', 'Nandurbar', 'Nashik', 'Navi Mumbai', 'Palghar', 'Panvel', 'Parbhani', 'Pimpri-Chinchwad', 'Pune', 'Raigad', 'Ratnagiri', 'Sangli', 'Satara', 'Sindhudurg', 'Solapur', 'Thane', 'Vasai-Virar', 'Wardha', 'Washim', 'Yavatmal'],
  'Manipur': ['Bishnupur', 'Chandel', 'Churachandpur', 'Imphal', 'Imphal East', 'Imphal West', 'Jiribam', 'Kakching', 'Kamjong', 'Kangpokpi', 'Noney', 'Pherzawl', 'Senapati', 'Tamenglong', 'Tengnoupal', 'Thoubal', 'Ukhrul'],
  'Meghalaya': ['Baghmara', 'East Garo Hills', 'East Jaintia Hills', 'East Khasi Hills', 'Eastern West Khasi Hills', 'Jowai', 'Nongstoin', 'North Garo Hills', 'Ri Bhoi', 'Shillong', 'South Garo Hills', 'South West Garo Hills', 'South West Khasi Hills', 'Tura', 'West Garo Hills', 'West Jaintia Hills', 'West Khasi Hills', 'Williamnagar'],
  'Mizoram': ['Aizawl', 'Champhai', 'Hnahthial', 'Khawzawl', 'Kolasib', 'Lawngtlai', 'Lunglei', 'Mamit', 'Saiha', 'Saitual', 'Serchhip'],
  'Nagaland': ['Chümoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Meluri', 'Mokokchung', 'Mon', 'Niuland', 'Noklak', 'Peren', 'Phek', 'Shamator', 'Tseminyü', 'Tuensang', 'Wokha', 'Zunheboto', 'Zünheboto'],
  'Odisha': ['Angul', 'Balangir', 'Balasore', 'Barbil', 'Bargarh', 'Baripada', 'Bhadrak', 'Bhawanipatna', 'Bhubaneswar', 'Boudh', 'Brahmapur', 'Cuttack', 'Debagarh', 'Dhenkanal', 'Gajapati', 'Ganjam', 'Jagatsinghpur', 'Jajpur', 'Jharsuguda', 'Kalahandi', 'Kandhamal', 'Kendrapara', 'Kendujhar', 'Khordha', 'Koraput', 'Malkangiri', 'Mayurbhanj', 'Nabarangpur', 'Nayagarh', 'Nuapada', 'Paradip', 'Puri', 'Rayagada', 'Rourkela', 'Sambalpur', 'Subarnapur', 'Sundargarh', 'Talcher'],
  'Punjab': ['Abohar', 'Amritsar', 'Barnala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib', 'Fazilka', 'Firozpur', 'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Kapurthala', 'Ludhiana', 'Malerkotla', 'Mansa', 'Moga', 'Mohali', 'Muktsar', 'Pathankot', 'Patiala', 'Phagwara', 'Rajpura', 'Ropar', 'Rupnagar', 'Sahibzada Ajit Singh Nagar', 'Sangrur', 'Shaheed Bhagat Singh Nagar', 'Sri Muktsar Sahib', 'Tarn Taran'],
  'Rajasthan': ['Ajmer', 'Alwar', 'Balotra', 'Banswara', 'Baran', 'Barmer', 'Beawar', 'Bharatpur', 'Bhilwara', 'Bhiwadi', 'Bikaner', 'Bundi', 'Chittorgarh', 'Churu', 'Dausa', 'Deeg', 'Dholpur', 'Didwana-Kuchaman', 'Dungarpur', 'Hanumangarh', 'Jaipur', 'Jaisalmer', 'Jalore', 'Jhalawar', 'Jhunjhunu', 'Jodhpur', 'Karauli', 'Khairthal-Tijara', 'Kishangarh', 'Kota', 'Kotputli-Behror', 'Nagaur', 'Neemrana', 'Pali', 'Phalodi', 'Pratapgarh', 'Rajsamand', 'Salumbar', 'Sawai Madhopur', 'Sikar', 'Sirohi', 'Sri Ganganagar', 'Tonk', 'Udaipur'],
  'Sikkim': ['Gangtok', 'Gyalshing', 'Jorethang', 'Mangan', 'Namchi', 'Pakyong', 'Rangpo', 'Soreng'],
  'Tamil Nadu': ['Ambattur', 'Ariyalur', 'Avadi', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Hosur', 'Kallakurichi', 'Kanchipuram', 'Kanyakumari', 'Karur', 'Krishnagiri', 'Kumbakonam', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Nagercoil', 'Namakkal', 'Ooty', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Sivakasi', 'Sriperumbudur', 'Tambaram', 'Tenkasi', 'Thanjavur', 'The Nilgiris', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupattur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar'],
  'Telangana': ['Adilabad', 'Bhadradri Kothagudem', 'Bhongir', 'Hanumakonda', 'Hyderabad', 'Jagtial', 'Jangaon', 'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam', 'Kumuram Bheem', 'Mahabubabad', 'Mahabubnagar', 'Mahbubnagar', 'Mancherial', 'Medak', 'Medchal', 'Medchal-Malkajgiri', 'Miryalaguda', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Ramagundam', 'Ranga Reddy', 'Sangareddy', 'Shamirpet', 'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri', 'Zaheerabad'],
  'Tripura': ['Agartala', 'Ambassa', 'Belonia', 'Dhalai', 'Dharmanagar', 'Gomati', 'Kailasahar', 'Khowai', 'North Tripura', 'Sabroom', 'Sepahijala', 'South Tripura', 'Udaipur', 'Unakoti', 'West Tripura'],
  'Uttar Pradesh': ['Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya', 'Azamgarh', 'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti', 'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria', 'Etah', 'Etawah', 'Faizabad', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Gautam Buddha Nagar', 'Ghaziabad', 'Ghazipur', 'Gonda', 'Gorakhpur', 'Greater Noida', 'Hamirpur', 'Hapur', 'Hardoi', 'Hathras', 'Jalaun', 'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur', 'Kanpur Dehat', 'Kanpur Nagar', 'Kasganj', 'Kaushambi', 'Kushinagar', 'Lakhimpur', 'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri', 'Mathura', 'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar', 'Noida', 'Pilibhit', 'Pratapgarh', 'Prayagraj', 'Rae Bareli', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal', 'Sant Kabir Nagar', 'Shahjahanpur', 'Shamli', 'Shravasti', 'Siddharthnagar', 'Sitapur', 'Sonbhadra', 'Sultanpur', 'Unnao', 'Varanasi', 'Vrindavan'],
  'Uttarakhand': ['Almora', 'Bageshwar', 'Chamoli', 'Champawat', 'Dehradun', 'Haldwani', 'Haridwar', 'Kashipur', 'Kotdwar', 'Nainital', 'Pauri Garhwal', 'Pithoragarh', 'Ramnagar', 'Rishikesh', 'Roorkee', 'Rudraprayag', 'Rudrapur', 'Sitarganj', 'Tehri Garhwal', 'Udham Singh Nagar', 'Uttarkashi'],
  'West Bengal': ['Alipurduar', 'Asansol', 'Bally', 'Bankura', 'Barasat', 'Bardhaman', 'Barrackpore', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur', 'Darjeeling', 'Durgapur', 'Haldia', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong', 'Kalyani', 'Kharagpur', 'Kolkata', 'Krishnanagar', 'Malda', 'Murshidabad', 'Nadia', 'North 24 Parganas', 'Paschim Bardhaman', 'Paschim Medinipur', 'Purba Bardhaman', 'Purba Medinipur', 'Purulia', 'Raiganj', 'Rishra', 'Serampore', 'Shantipur', 'Siliguri', 'South 24 Parganas', 'Uluberia', 'Uttar Dinajpur'],
  // Union Territories
  'Andaman and Nicobar Islands': ['Car Nicobar', 'Diglipur', 'Mayabunder', 'Nicobar', 'North and Middle Andaman', 'Port Blair', 'Rangat', 'South Andaman'],
  'Chandigarh': ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Amli', 'Dadra and Nagar Haveli', 'Daman', 'Diu', 'Silvassa'],
  'Delhi': ['Delhi'],
  'Jammu and Kashmir': ['Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal', 'Jammu', 'Kathua', 'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama', 'Rajouri', 'Ramban', 'Reasi', 'Samba', 'Shopian', 'Sopore', 'Srinagar', 'Udhampur'],
  'Ladakh': ['Changthang', 'Drass', 'Kargil', 'Leh', 'Nubra', 'Sham', 'Zanskar'],
  'Lakshadweep': ['Agatti', 'Andrott', 'Kavaratti', 'Lakshadweep', 'Minicoy'],
  'Puducherry': ['Karaikal', 'Mahe', 'Puducherry', 'Yanam'],
};
const INDIA_STATES = Object.keys(INDIA_STATE_CITIES).sort();

const formSteps = [
  { title: 'Owner Details', fields: ['listing_type', 'contactPerson', 'contactNumber', 'alt_phone_number', 'uploadedBy'] },
  { title: 'Location Details', fields: ['address', 'city', 'state', 'googleLocation', 'landType', ...Object.keys(MEASUREMENTS).filter(key => MEASUREMENTS[key].step === 1)] },
  { title: 'Technical Specs', fields: ['warehouseType', 'totalSpaceSqft', 'chargeableArea', 'washroom_count', 'numberOfDocks', 'canopyType', 'flooringType', 'ventilationType', ...Object.keys(MEASUREMENTS).filter(key => MEASUREMENTS[key].step !== 1)] },
  { title: 'Compliances', fields: ['compliances', 'fireNocAvailable', 'fireSafetyMeasures'] },
  { title: 'Commercials', fields: ['ratePerSqft', 'availabilityLastReviewedOn', 'handoverType', 'handoverDate', 'handoverLeadValue', 'handoverLeadUnit', 'lockInDate'] },
  { title: 'Media', fields: [] },
  { title: 'Scout Notes', fields: [] },
];

const INITIAL_VALUES = {
  warehouseOwnerType: '', warehouseType: '', address: '',
  city: '', state: '', postalCode: '', googleLocation: '',
  contactPerson: '', contactNumber: '',
  totalSpaceSqft: [1000], ratePerSqft: '', numberOfDocks: '',
  clearHeightFt: '', availability: '', isBroker: '', uploadedBy: '',
  availabilityLastReviewedOn: '', status: '', lockInDate: '',
  handoverType: 'Fixed', handoverDate: '', handoverLeadValue: '', handoverLeadUnit: '',
  compliances: '', otherSpecifications: '',
  fireNocAvailable: null,
  fireSafetyMeasures: '', landType: '', approachRoadWidth: '',
  powerKva: '', pollutionZone: '', vaastuCompliance: '',
  dimensions: '', parkingDockingSpace: '', photos: '', media: null,
  // Newly added fields
  listing_type: '',
  alt_phone_number: '', land_parcel_size: '', builtup_area: '',
  owner_warmnth: '', distance_from_highway: '', is_builder: false,
  owner_of_multiple_sites: '', carpet_area: '', nearest_transport: '',
  fire_exits: '', fire_compliance_cert_type: '',
  washroom_count: '',
  ownerCompanyName: '', ownerAltPoc: '',
  gateSizeFt: '', dockApronLengthFt: '', setbackArea: '', ccRoads: '',
  wallAndSecurityRoom: '', plinthHeightFt: '',
  dockDimension: '', canopyType: '', dockPlatformType: '', otherDockingSpecs: '',
  flooringType: '', floorStrengthPerSqm: '', ventilationType: '',
  insulationPresent: '', insulationType: '',
  lightingDetails: '', centreHeight: '',
  waterSupply: '',
  // RCC-only fields (rendered only when warehouseType is 'RCC')
  totalFloors: '', liftAccess: false, passengerLiftCount: '',
  serviceLiftCount: '', liftLoadCapacity: '',
  cam: '', chargeableArea: '',
  scoutNotes: '',
  // Array, not a string: sent to the API exactly as held here.
  suitableFor: [],
};

const hydrateValues = values => ({ ...hydrateMeasurements(values), contactNumber: phoneState(values.contactNumber), alt_phone_number: phoneState(values.alt_phone_number) });

/** Flatten initialData (including nested WarehouseData) into form shape */
const toFormValues = (d) => {
  if (!d) return hydrateValues({ ...INITIAL_VALUES });
  const wd = d.WarehouseData || d.warehouseData || d;
  return hydrateValues({
    warehouseOwnerType: d.warehouseOwnerType || '',
    warehouseType: d.warehouseType || '',
    address: d.address || '',
    city: d.city || '',
    state: d.state || '',
    postalCode: d.postalCode || '',
    googleLocation: d.googleLocation || '',
    contactPerson: d.contactPerson || '',
    contactNumber: d.contactNumber || '',
    totalSpaceSqft: Array.isArray(d.totalSpaceSqft)
      ? d.totalSpaceSqft
      : d.totalSpaceSqft ? [d.totalSpaceSqft] : [1000],
    ratePerSqft: d.ratePerSqft ?? '',
    numberOfDocks: d.numberOfDocks ?? '',
    clearHeightFt: d.clearHeightFt ?? '',
    availability: d.availability || '',
    availabilityLastReviewedOn: dateInputValue(d.availabilityLastReviewedOn),
    status: d.status || '',
    lockInDate: dateInputValue(d.lockInDate),
    handoverType: d.handoverType === 'VARIABLE' ? 'Variable' : 'Fixed',
    handoverDate: dateInputValue(d.handoverDate),
    handoverLeadValue: d.handoverLeadValue ?? '',
    handoverLeadUnit: HANDOVER_UNIT_OPTIONS.find(unit => unit.toUpperCase() === d.handoverLeadUnit) || '',
    isBroker: d.isBroker || '',
    uploadedBy: d.uploadedBy || '',
    compliances: d.compliances || '',
    otherSpecifications: d.otherSpecifications || '',
    fireNocAvailable: wd.fireNocAvailable == null ? null : wd.fireNocAvailable === true || wd.fireNocAvailable === 'true',
    fireSafetyMeasures: wd.fireSafetyMeasures || '',
    landType: wd.landType || '',
    approachRoadWidth: wd.approachRoadWidth ?? '',
    powerKva: wd.powerKva ?? '',
    pollutionZone: wd.pollutionZone || '',
    vaastuCompliance: wd.vaastuCompliance === true || wd.vaastuCompliance === 'true',
    dimensions: wd.dimensions || '',
    parkingDockingSpace: wd.parkingDockingSpace || '',
    photos: d.photos || '',
    media: getMediaFromWarehouse(d),
    // Newly added fields
    listing_type: d.listing_type || '',
    alt_phone_number: d.alt_phone_number || '',
    land_parcel_size: d.land_parcel_size || '',
    builtup_area: d.builtup_area || '',
    owner_warmnth: d.owner_warmnth || '',
    distance_from_highway: d.distance_from_highway || '',
    is_builder: d.is_builder === true || d.is_builder === 'true',
    owner_of_multiple_sites: d.owner_of_multiple_sites || '',
    carpet_area: d.carpet_area || '',
    nearest_transport: d.nearest_transport || '',
    fire_exits: d.fire_exits || '',
    fire_compliance_cert_type: d.fire_compliance_cert_type || '',
    washroom_count: d.washroom_count || '',
    ownerCompanyName: d.ownerCompanyName || '',
    ownerAltPoc: d.ownerAltPoc || '',
    gateSizeFt: d.gateSizeFt || '',
    dockApronLengthFt: d.dockApronLengthFt || '',
    setbackArea: d.setbackArea || '',
    ccRoads: d.ccRoads || '',
    wallAndSecurityRoom: d.wallAndSecurityRoom || '',
    plinthHeightFt: d.plinthHeightFt || '',
    dockDimension: d.dockDimension || '',
    canopyType: d.canopyType || '',
    dockPlatformType: d.dockPlatformType || '',
    otherDockingSpecs: d.otherDockingSpecs || '',
    flooringType: d.flooringType || '',
    floorStrengthPerSqm: d.floorStrengthPerSqm || '',
    ventilationType: d.ventilationType || '',
    insulationPresent: d.insulationPresent || '',
    insulationType: d.insulationType || '',
    lightingDetails: d.lightingDetails || '',
    waterSupply: waterSupplyToLabel(d.waterSupply),
    centreHeight: d.centreHeight || '',
    // RCC-only fields
    totalFloors: d.totalFloors || '',
    liftAccess: d.liftAccess === true || d.liftAccess === 'true',
    passengerLiftCount: d.passengerLiftCount || '',
    serviceLiftCount: d.serviceLiftCount || '',
    liftLoadCapacity: d.liftLoadCapacity || '',
    cam: d.cam || '',
    chargeableArea: d.chargeableArea ?? '',
    scoutNotes: d.scoutNotes || '',
    suitableFor: Array.isArray(d.suitableFor) ? d.suitableFor : [],
  });
};

// ── Reusable UI (JSX + CSS, no component library) ─────────────────────────────

const FormSteps = ({ steps, current, isMobile, onStepClick, canNavigateToStep }) => (
  <div className="form-steps-wrap">
    <div className="form-steps" role="list" aria-label="Form steps">
      {steps.map((s, i) => {
        const canNavigate = i !== current && canNavigateToStep(i);
        return (
          <div
            key={s.title}
            role="listitem"
            className={
              'form-steps__item'
              + (i < current ? ' form-steps__item--complete' : '')
              + (i === current ? ' form-steps__item--current' : '')
              + (i > current ? ' form-steps__item--todo' : '')
              + (canNavigate ? ' form-steps__item--clickable' : '')
            }
          >
            <button
              type="button"
              className="form-steps__badge"
              aria-current={i === current ? 'step' : undefined}
              aria-label={canNavigate ? `Go to ${s.title}` : s.title}
              disabled={!canNavigate}
              onClick={() => canNavigate && onStepClick(i)}
            >
              {i + 1}
            </button>
            {!isMobile && <span className="form-steps__title">{s.title}</span>}
          </div>
        );
      })}
    </div>
    {isMobile && <p className="form-steps__mobile-title">{steps[current]?.title}</p>}
  </div>
);

// Scroll to a form field, walking up to the nearest scrollable ancestor and
// computing the offset manually. Falls back to window scroll when the field
// lives in the document scroll context. Accepts a single field name or an
// array — when given an array, picks the field whose DOM element appears
// topmost in the document.
const scrollFieldIntoView = (fieldNameOrList) => {
  const names = Array.isArray(fieldNameOrList) ? fieldNameOrList : [fieldNameOrList];
  let el = null;
  let topY = Infinity;
  for (const name of names) {
    if (!name) continue;
    const candidate = document.querySelector(`[data-field="${name}"]`);
    if (!candidate) continue;
    const y = candidate.getBoundingClientRect().top;
    if (y < topY) { topY = y; el = candidate; }
  }
  if (!el) return;
  let container = el.parentElement;
  while (container && container !== document.body) {
    const style = window.getComputedStyle(container);
    if (/(auto|scroll)/.test(style.overflowY) && container.scrollHeight > container.clientHeight) break;
    container = container.parentElement;
  }
  if (container && container !== document.body) {
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const top = elRect.top - containerRect.top + container.scrollTop - (container.clientHeight / 2) + (elRect.height / 2);
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  if (typeof el.focus === 'function') el.focus({ preventScroll: true });
};

const FormSpinner = ({ tip, large }) => (
  <div className={large ? 'form-spinner form-spinner--lg' : 'form-spinner'}>
    <div className="form-spinner__arc" aria-hidden />
    {tip && <p className="form-spinner__tip">{tip}</p>}
  </div>
);

const HelpTip = ({ text }) => (
  <span className="form-help" tabIndex={0}>
    <span className="form-help__icon" aria-hidden>?</span>
    <span className="form-help__tip" role="tooltip">{text}</span>
  </span>
);

const Field = ({ label, required, error, warning, children, style, tooltip, htmlFor }) => (
  <div className="form-field" style={style}>
    {label && (
      <label className="form-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="form-required"> *</span>}
        {tooltip && <HelpTip text={tooltip} />}
      </label>
    )}
    {children}
    {error && <div className="form-error" role="alert">{error}</div>}
    {!error && warning && <div className="form-warning">{warning}</div>}
  </div>
);

const TextInput = ({ value, onChange, mobile: _m, placeholder, type = 'text', inputMode, maxLength, autoComplete, ...rest }) => (
  <input
    className="form-input"
    type={type}
    inputMode={inputMode}
    value={value ?? ''}
    onChange={e => onChange(e.target.value)}
    placeholder={placeholder}
    maxLength={maxLength}
    autoComplete={autoComplete || 'off'}
    {...rest}
  />
);

const TextAreaInput = ({ value, onChange, mobile: _m, placeholder, rows = 3, ...rest }) => (
  <textarea
    className="form-input"
    value={value ?? ''}
    onChange={e => onChange(e.target.value)}
    placeholder={placeholder}
    rows={rows}
    {...rest}
  />
);

const SelectInput = ({ value, onChange, mobile: _m, placeholder, options, allowClear = false, ...rest }) => {
  // Preserve free-text values that don't match a predefined option, so an
  // existing entry is shown (and not silently overwritten) in edit mode while
  // the dropdown still lets the user switch to a standard option.
  const hasCustomValue = value != null && value !== '' && !options.includes(value);
  return (
    <select
      className="form-input"
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      {...rest}
    >
      <option value="" disabled={!allowClear}>{placeholder}</option>
      {hasCustomValue && <option value={value}>{value} (current)</option>}
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
};

const ComboBox = ({ value, onChange, options, placeholder, disabled, mobile: _m, ...rest }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = options.filter(o => o.toLowerCase().includes(query.toLowerCase()));

  const select = (opt) => {
    onChange(opt);
    setOpen(false);
    setQuery('');
  };

  const handleFocus = () => {
    if (!disabled) { setOpen(true); setQuery(''); }
  };

  const handleChange = (e) => {
    setQuery(e.target.value);
    setOpen(true);
  };

  return (
    <div ref={ref} className="combobox-wrap">
      <input
        className="form-input"
        value={open ? query : (value || '')}
        placeholder={disabled ? 'Select state first' : placeholder}
        disabled={!!disabled}
        onFocus={handleFocus}
        onChange={handleChange}
        autoComplete="off"
        readOnly={false}
        {...rest}
      />
      {open && filtered.length > 0 && (
        <ul className="combobox-list">
          {filtered.map(o => (
            <li
              key={o}
              className={`combobox-option${o === value ? ' combobox-option--selected' : ''}`}
              onMouseDown={() => select(o)}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
      {open && !filtered.length && query && (
        <div className="combobox-empty">No matches for &quot;{query}&quot;</div>
      )}
    </div>
  );
};

const ToggleSwitch = ({ checked, onChange, yesLabel = 'Yes', noLabel = 'No' }) => (
  <div className="form-toggle-split" role="group" aria-label="Toggle">
    <button
      type="button"
      className={`form-toggle-split__btn${!checked ? ' is-active' : ''}`}
      onClick={() => onChange(false)}
    >
      {noLabel}
    </button>
    <button
      type="button"
      className={`form-toggle-split__btn${checked ? ' is-active' : ''}`}
      onClick={() => onChange(true)}
    >
      {yesLabel}
    </button>
  </div>
);

/**
 * Tap-to-select tags.
 *
 * Every option is on screen and each is its own tap target, which suits a form
 * filled on a phone at a site far better than a dropdown. Rendered as real
 * buttons with aria-pressed so it is operable by keyboard and announced
 * correctly, rather than styled divs.
 *
 * @param {string[]} value - selected codes
 * @param {(next: string[]) => void} onChange
 * @param {{value: string, label: string}[]} options
 */
const TagSelect = ({ value, onChange, options }) => {
  const selected = Array.isArray(value) ? value : [];
  const toggle = (v) => onChange(
    selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v],
  );

  return (
    <>
      <div className="form-tags" role="group" aria-label="Suitable for">
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              className={`form-tags__btn${on ? ' is-active' : ''}`}
              onClick={() => toggle(o.value)}
            >
              {on && <span className="form-tags__tick" aria-hidden="true">✓</span>}
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="form-tags__hint">
        {selected.length ? `${selected.length} selected` : 'Tap all that apply. Optional.'}
      </p>
    </>
  );
};

const Section = ({ title, children }) => (
  <section>
    <h2 className="form-section__title">{title}</h2>
    {children}
  </section>
);

// ── Main component ────────────────────────────────────────────────────────────

const DRAFT_STORAGE_KEY = 'warehouseForm:draft:v1';

const loadDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.values) return null;
    // Earlier drafts defaulted unanswered Fire NOC to false. Ask explicitly.
    if ((parsed.version || 1) < 3 && parsed.values.fireNocAvailable !== true) parsed.values.fireNocAvailable = null;
    return parsed;
  } catch {
    return null;
  }
};

// A delayed autosave or response in one tab must leave a different form
// saved in another tab intact. Legacy drafts have no key until first saved.
const canUpdateDraft = (expectedKey) => {
  const storedKey = loadDraft()?.submissionKey;
  return !storedKey || storedKey === expectedKey;
};

const saveDraft = (values, currentStep, submissionKey) => {
  if (!canUpdateDraft(submissionKey)) return;
  try {
    localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ version: 3, values, currentStep, submissionKey, savedAt: Date.now() })
    );
  } catch {
    // Quota exceeded or storage unavailable — drop the draft silently.
  }
};

const clearDraft = (expectedKey) => {
  if (!canUpdateDraft(expectedKey)) return;
  try { localStorage.removeItem(DRAFT_STORAGE_KEY); } catch { /* ignore */ }
};

const WarehouseForm = ({ visible, confirmReset, onCancel, onSubmit, initialData = null, loading = false }) => {
  const { isMobile } = useViewport();
  const readinessId = useId();
  const [availabilitySnapshot, setAvailabilitySnapshot] = useState(null);
  const reviewDateTouched = useRef(false);
  const [formBaseline, setFormBaseline] = useState(null);
  const [values, setValues] = useState(() => toFormValues(null));
  const locationChanged = !initialData || (values.googleLocation || '').trim() !== (initialData.googleLocation || '').trim();
  const [errors, setErrors] = useState({});
  const [incompleteInputs, setIncompleteInputs] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [draftRestored, setDraftRestored] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const submissionKey = useRef(null);
  const validationScroll = useRef(null);
  // A replacement form can have fields with the same names.
  useEffect(() => () => clearTimeout(validationScroll.current), [visible]);
  const [submitReady, setSubmitReady] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Detect virtual keyboard via visualViewport so the sticky action bar can
  // hide only while the keyboard is actually up — not just while an input is
  // focused (Android back-button dismiss leaves focus but closes the keyboard).
  useEffect(() => {
    if (!isMobile || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => {
      const occluded = window.innerHeight - vv.height;
      setKeyboardOpen(occluded > 150);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [isMobile]);

  // Anti-double-click protection for submit button
  useEffect(() => {
    if (currentStep === formSteps.length - 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSubmitReady(false);
      const t = setTimeout(() => setSubmitReady(true), 500);
      return () => clearTimeout(t);
    }
  }, [currentStep]);

  // Reset form when modal opens
  const [initialSnapshot, setInitialSnapshot] = useState(null);
  const [contactTouched, setContactTouched] = useState(false);
  useEffect(() => {
    if (visible) {
      // Only restore a draft when this is a brand-new form (no initialData edit context).
      const draft = !initialData ? loadDraft() : null;
      submissionKey.current = draft?.submissionKey || crypto.randomUUID();
      reviewDateTouched.current = false;
      if (draft) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setValues(hydrateValues({ ...INITIAL_VALUES, ...draft.values }));
        setCurrentStep(Number.isInteger(draft.currentStep) ? draft.currentStep : 0);
        setDraftRestored(true);
      } else {
        setValues(toFormValues(initialData));
        setCurrentStep(0);
        setDraftRestored(false);
      }
      setErrors({});
      setIncompleteInputs({});
      setAvailabilitySnapshot(draft?.values || initialData);
      setInitialSnapshot(initialData);
      setFormBaseline(pptFormSnapshot(initialData));
      setContactTouched(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Persist draft on change (debounced). Skip while editing an existing record.
  useEffect(() => {
    if (!visible || initialData || submitting) return;
    const t = setTimeout(() => saveDraft(values, currentStep, submissionKey.current), 400);
    return () => clearTimeout(t);
  }, [visible, initialData, values, currentStep, submitting]);

  // Patch in background-fetched contact number without resetting the form
  useEffect(() => {
    if (visible && !contactTouched && initialData && initialSnapshot &&
      initialData.id === initialSnapshot.id &&
      initialData.contactNumber !== initialSnapshot.contactNumber) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValues(prev => ({ ...prev, contactNumber: initialData.contactNumber ? phoneState(initialData.contactNumber) : prev.contactNumber }));
      setInitialSnapshot(initialData);
    }
  }, [visible, initialData, initialSnapshot, contactTouched]);

  const set = (field) => (val) => {
    const availabilityChanged = field === 'availability'
      && normalizeAvailability(values.availability) !== normalizeAvailability(val);
    if (field === 'availabilityLastReviewedOn') reviewDateTouched.current = true;
    const reviewDateUpdate = field === 'availability' && !reviewDateTouched.current
      ? { availabilityLastReviewedOn: suggestedReviewDate(availabilitySnapshot, val) } : {};
    setValues(prev => ({ ...prev, [field]: val, ...reviewDateUpdate }));
    if (availabilityChanged) {
      setIncompleteInputs(prev => ({ ...prev, availabilityLastReviewedOn: false }));
    }
    // Unmounting a native input discards its partial, uncommitted text. Complete
    // values remain in form state and are restored when switching back.
    if (field === 'handoverType') {
      setIncompleteInputs(prev => ({ ...prev, handoverDate: false, handoverLeadValue: false }));
    }
    if (field === 'contactNumber') setContactTouched(true);
    // Clear error on change
    if (field === 'warehouseType') {
      const nextErrors = pptFormErrors({ ...values, warehouseType: val }, formBaseline || initialData);
      setErrors(prev => ({ ...prev, warehouseType: null,
        ...Object.fromEntries([...BTS_OPTIONAL_FIELDS, 'land_parcel_size']
          .filter(key => prev[key]).map(key => [key, nextErrors[key] || null])),
      }));
    } else if (errors[field] || availabilityChanged) {
      setErrors(prev => ({
        ...prev, [field]: null,
        ...(availabilityChanged ? { availabilityLastReviewedOn: null } : {}),
      }));
    }
  };

  const trackInputValidity = event => {
    const field = event.currentTarget.dataset.field;
    const badInput = event.currentTarget.validity.badInput;
    // Native date/number controls expose partial text as value="". Date segments
    // may not emit input/change until complete, so also check keyup and blur.
    setIncompleteInputs(prev => Boolean(prev[field]) === badInput ? prev : { ...prev, [field]: badInput });
  };

  const setStateField = (val) => {
    const autoCity = val === 'Delhi' ? 'New Delhi' : val === 'Chandigarh' ? 'Chandigarh' : '';
    setValues(prev => ({ ...prev, state: val, city: autoCity }));
    setErrors(prev => ({ ...prev, state: null, city: null }));
  };

  const pptRequired = key => pptFieldRequired(formBaseline || initialData, key, values);

  // ── Validation ──────────────────────────────────────────────────────────────

  const getStepErrors = (stepIndex) => {
    const e = {};
    const fields = formSteps[stepIndex].fields;
    if (fields.includes('listing_type') && !values.listing_type) e.listing_type = 'Listing type is required';
    if (fields.includes('warehouseType') && !values.warehouseType?.trim()) e.warehouseType = 'Warehouse type is required';
    if (fields.includes('address') && !values.address?.trim()) e.address = 'Address is required';
    if (fields.includes('city') && !values.city?.trim()) e.city = 'City is required';
    if (fields.includes('state') && !values.state?.trim()) e.state = 'State is required';
    if (fields.includes('contactPerson') && !values.contactPerson?.trim()) e.contactPerson = 'Contact person is required';
    for (const field of ['contactNumber', 'alt_phone_number']) {
      if (fields.includes(field)) {
        const error = phoneError(values[field], { required: field === 'contactNumber', allowLegacy: Boolean(initialData) });
        if (error) e[field] = error;
      }
    }
    if (fields.includes('landType')) {
      const original = initialData?.WarehouseData?.landType ?? initialData?.warehouseData?.landType ?? '';
      if ((!initialData || values.landType !== original) && !values.landType?.trim()) e.landType = 'Land Type is required';
    }
    if (fields.includes('googleLocation') && locationChanged) {
      if (!values.googleLocation?.trim()) e.googleLocation = 'Google Location URL is required';
    }
    for (const field of Object.keys(MEASUREMENTS)) {
      if (fields.includes(field)) {
        const error = measurementError(values[field], field);
        if (error) e[field] = error;
      }
    }
    if (fields.includes('washroom_count')) {
      const error = washroomError(values.washroom_count);
      if (error) e.washroom_count = error;
    }
    if (fields.includes('totalSpaceSqft')) {
      const spaces = (values.totalSpaceSqft || []).filter(v => v != null && v !== '' && v > 0);
      if (spaces.length === 0) {
        e.totalSpaceSqft = 'At least one space value is required';
      } else if (spaces.some(v => !Number.isInteger(Number(v)))) {
        e.totalSpaceSqft = 'Space values must be whole numbers (no decimals)';
      }
    }
    if (fields.includes('ratePerSqft') && pptRequired('ratePerSqft') && !values.ratePerSqft && values.ratePerSqft !== 0) e.ratePerSqft = 'Rate per sq ft is required';
    if (fields.includes('uploadedBy') && !values.uploadedBy?.trim()) e.uploadedBy = 'Uploaded by is required';
    if (fields.includes('compliances') && pptRequired('compliances') && !values.compliances) e.compliances = 'Compliance info is required';

    if (fields.includes('chargeableArea') && values.chargeableArea !== '' && values.chargeableArea != null) {
      const n = Number(values.chargeableArea);
      if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
        e.chargeableArea = 'Chargeable area must be a non-negative whole number';
      }
    }

    for (const field of ['availabilityLastReviewedOn', 'handoverDate', 'lockInDate']) {
      if (fields.includes(field) && (incompleteInputs[field] || (values[field] && !isCalendarDate(values[field])))) {
        if (field === 'handoverDate' && values.handoverType === 'Variable') {
          e.handoverType = 'Switch to Fixed to correct the handover date';
        } else {
          e[field] = 'Enter a complete, valid date';
        }
      }
    }

    if (fields.includes('availabilityLastReviewedOn') && values.availabilityLastReviewedOn && !e.availabilityLastReviewedOn) {
      if (!values.availability?.trim()) {
        e.availabilityLastReviewedOn = 'Select availability before recording a review date';
      } else if (values.availabilityLastReviewedOn > todayInIndia()) {
        e.availabilityLastReviewedOn = 'Review date cannot be in the future';
      }
    }

    if (fields.includes('handoverLeadValue') && (incompleteInputs.handoverLeadValue || (values.handoverLeadValue !== '' && values.handoverLeadValue != null))) {
      const n = Number(values.handoverLeadValue);
      if (incompleteInputs.handoverLeadValue || !Number.isInteger(n) || n < 1 || n > 120) {
        // Both modes are saved. Point to the visible mode selector if the invalid
        // lead time is currently hidden, so the scout can get back to its input.
        if (values.handoverType === 'Variable') {
          e.handoverLeadValue = 'Lead time must be a whole number between 1 and 120';
        } else {
          e.handoverType = 'Switch to Variable to correct the lead time (a whole number between 1 and 120)';
        }
      }
    }

    for (const [key, error] of Object.entries(pptFormErrors(values, formBaseline || initialData))) {
      if (fields.includes(key)) e[key] ||= error;
    }
    return e;
  };

  const validateStep = (stepIndex) => {
    clearTimeout(validationScroll.current);
    const e = getStepErrors(stepIndex);
    const fields = formSteps[stepIndex].fields;

    setErrors(prev => {
      const newErrors = { ...prev };
      fields.forEach(f => delete newErrors[f]);
      return { ...newErrors, ...e };
    });

    if (Object.keys(e).length > 0) {
      const missingKeys = Object.keys(e);
      validationScroll.current = setTimeout(() => scrollFieldIntoView(missingKeys), 50);
      return false;
    }
    return true;
  };

  const canNavigateToStep = (stepIndex) => {
    if (stepIndex < 0 || stepIndex >= formSteps.length) return false;
    for (let i = 0; i < stepIndex; i += 1) {
      if (Object.keys(getStepErrors(i)).length > 0) return false;
    }
    return true;
  };

  const handleNext = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    setCurrentStep(prev => prev - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStepClick = (stepIndex) => {
    if (stepIndex === currentStep || !canNavigateToStep(stepIndex)) return;
    setCurrentStep(stepIndex);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Submit ──────────────────────────────────────────────────────────────────

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || loading) return;
    // Guard: only submit on the final step (Scout Notes). This prevents accidental
    // form submission when the user presses Enter on earlier steps, since all
    // steps are rendered in the DOM and the browser can find the submit button.
    if (currentStep !== formSteps.length - 1) return;
    // Restored drafts can open on the final step; recheck earlier steps before saving.
    const invalidStep = formSteps.findIndex((_, index) => Object.keys(getStepErrors(index)).length > 0);
    if (invalidStep !== -1) {
      setCurrentStep(invalidStep);
      validateStep(invalidStep);
      return;
    }
    if (mediaUploading) {
      setErrors(prev => ({ ...prev, _media: 'Please wait for media uploads to finish before submitting.' }));
      return;
    }

    setSubmitting(true);
    try {
      // Build media from form state (the FileUpload now manages a media object)
      const media = values.media || { images: [], videos: [], docs: [] };
      const hasMedia = (media.images?.length || 0) + (media.videos?.length || 0) + (media.docs?.length || 0) > 0;

      // Double-write: flatten media back to photos CSV for legacy column
      const allUrls = [...(media.images || []), ...(media.videos || []), ...(media.docs || [])];
      const photosValue = allUrls.length > 0 ? allUrls.join(',') : null;

      const submissionValues = {
        ...serializeMeasurements(values),
        contactNumber: serializePhone(values.contactNumber, Boolean(initialData)),
        alt_phone_number: serializePhone(values.alt_phone_number, Boolean(initialData)),
      };
      const payload = {
        ...(formBaseline && { expectedFormValues: formBaseline }),
        warehouseOwnerType: submissionValues.warehouseOwnerType || null,
        warehouseType: submissionValues.warehouseType,
        address: submissionValues.address,
        googleLocation: submissionValues.googleLocation || null,
        city: submissionValues.city,
        state: submissionValues.state,
        postalCode: submissionValues.postalCode || null,
        contactPerson: submissionValues.contactPerson,
        contactNumber: submissionValues.contactNumber,
        totalSpaceSqft: (submissionValues.totalSpaceSqft || []).filter(v => v != null && v > 0),
        numberOfDocks: submissionValues.numberOfDocks === '' || submissionValues.numberOfDocks == null ? null : String(submissionValues.numberOfDocks),
        clearHeightFt: submissionValues.clearHeightFt ? String(submissionValues.clearHeightFt) : null,
        compliances: submissionValues.compliances,
        otherSpecifications: submissionValues.otherSpecifications || null,
        ratePerSqft: submissionValues.ratePerSqft !== '' && submissionValues.ratePerSqft != null ? String(submissionValues.ratePerSqft) : '',
        availability: submissionValues.availability || null,
        availabilityLastReviewedOn: submissionValues.availabilityLastReviewedOn || null,
        status: submissionValues.status || null,
        // Preserve both modes when switching, matching the dashboard and API.
        handoverType: submissionValues.handoverType === 'Variable' ? 'VARIABLE' : 'FIXED',
        handoverDate: submissionValues.handoverDate || null,
        handoverLeadValue: submissionValues.handoverLeadValue === '' || submissionValues.handoverLeadValue == null
          ? null
          : Number(submissionValues.handoverLeadValue),
        handoverLeadUnit: submissionValues.handoverLeadUnit ? submissionValues.handoverLeadUnit.toUpperCase() : null,
        lockInDate: submissionValues.lockInDate || null,
        uploadedBy: submissionValues.uploadedBy,
        isBroker: submissionValues.isBroker || null,
        photos: photosValue,
        media: hasMedia ? media : null,
        // Newly added fields (all optional)
        listing_type: submissionValues.listing_type || null,
        alt_phone_number: submissionValues.alt_phone_number || null,
        land_parcel_size: submissionValues.land_parcel_size || null,
        builtup_area: submissionValues.builtup_area || null,
        owner_warmnth: submissionValues.owner_warmnth || null,
        distance_from_highway: submissionValues.distance_from_highway || null,
        is_builder: typeof submissionValues.is_builder === 'boolean' ? submissionValues.is_builder : null,
        owner_of_multiple_sites: submissionValues.owner_of_multiple_sites || null,
        carpet_area: submissionValues.carpet_area || null,
        nearest_transport: submissionValues.nearest_transport || null,
        fire_exits: submissionValues.fire_exits || null,
        fire_compliance_cert_type: submissionValues.fire_compliance_cert_type || null,
        washroom_count: submissionValues.washroom_count || null,
        ownerCompanyName: submissionValues.ownerCompanyName || null,
        ownerAltPoc: submissionValues.ownerAltPoc || null,
        gateSizeFt: submissionValues.gateSizeFt || null,
        dockApronLengthFt: submissionValues.dockApronLengthFt || null,
        setbackArea: submissionValues.setbackArea || null,
        ccRoads: typeof submissionValues.ccRoads === 'boolean'
          ? (submissionValues.ccRoads ? 'true' : 'false')
          : (submissionValues.ccRoads || null),
        wallAndSecurityRoom: submissionValues.wallAndSecurityRoom || null,
        plinthHeightFt: submissionValues.plinthHeightFt || null,
        dockDimension: submissionValues.dockDimension || null,
        canopyType: submissionValues.canopyType || null,
        dockPlatformType: submissionValues.dockPlatformType || null,
        otherDockingSpecs: submissionValues.otherDockingSpecs || null,
        flooringType: submissionValues.flooringType || null,
        floorStrengthPerSqm: submissionValues.floorStrengthPerSqm || null,
        ventilationType: submissionValues.ventilationType || null,
        insulationPresent: typeof submissionValues.insulationPresent === 'boolean'
          ? (submissionValues.insulationPresent ? 'true' : 'false')
          : (submissionValues.insulationPresent || null),
        insulationType: submissionValues.insulationType || null,
        lightingDetails: submissionValues.lightingDetails || null,
        waterSupply: waterSupplyToEnum(submissionValues.waterSupply),
        centreHeight: submissionValues.centreHeight || null,
        // RCC-only fields. Sent regardless of the current warehouseType so that
        // switching type away from RCC hides the inputs without wiping the data.
        totalFloors: submissionValues.totalFloors || null,
        liftAccess: typeof submissionValues.liftAccess === 'boolean' ? submissionValues.liftAccess : null,
        passengerLiftCount: submissionValues.passengerLiftCount || null,
        serviceLiftCount: submissionValues.serviceLiftCount || null,
        liftLoadCapacity: submissionValues.liftLoadCapacity || null,
        cam: submissionValues.cam || null,
        chargeableArea: submissionValues.chargeableArea === '' || submissionValues.chargeableArea == null
          ? null
          : Number(submissionValues.chargeableArea),
        scoutNotes: submissionValues.scoutNotes?.trim() || null,
        // Always an array: the column defaults to [] and the API reads an
        // empty array as "no tags" rather than as unset.
        suitableFor: Array.isArray(submissionValues.suitableFor) ? submissionValues.suitableFor : [],
        warehouseData: {
          dimensions: submissionValues.dimensions || null,
          fireNocAvailable: typeof submissionValues.fireNocAvailable === 'boolean' ? submissionValues.fireNocAvailable : null,
          fireSafetyMeasures: submissionValues.fireSafetyMeasures || null,
          landType: submissionValues.landType || null,
          approachRoadWidth: submissionValues.approachRoadWidth ? String(submissionValues.approachRoadWidth) : null,
          parkingDockingSpace: submissionValues.parkingDockingSpace || null,
          pollutionZone: submissionValues.pollutionZone || null,
          powerKva: submissionValues.powerKva ? String(submissionValues.powerKva) : null,
          vaastuCompliance: typeof submissionValues.vaastuCompliance === 'boolean'
            ? (submissionValues.vaastuCompliance ? 'true' : 'false')
            : (submissionValues.vaastuCompliance || null),
        },
      };

      if (!initialData) {
        payload.submissionKey = submissionKey.current;
        // A reload while the request is in flight must restore this exact form.
        saveDraft(values, currentStep, submissionKey.current);
      }
      await onSubmit(payload);
      submissionKey.current = crypto.randomUUID();
      if (!initialData) clearDraft(payload.submissionKey);
      setDraftRestored(false);
      setValues(toFormValues(null));
      setAvailabilitySnapshot(null);
      reviewDateTouched.current = false;
      setIncompleteInputs({});
      setCurrentStep(0);
    } catch (err) {
      // Form data is preserved so the user can retry
      if (import.meta.env.DEV) console.error('Form submission error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDiscardDraft = useCallback(() => {
    if (submitting || loading) return;
    clearTimeout(validationScroll.current);
    if (!initialData) clearDraft(submissionKey.current);
    submissionKey.current = crypto.randomUUID();
    setDraftRestored(false);
    setValues(toFormValues(null));
    setAvailabilitySnapshot(null);
    reviewDateTouched.current = false;
    setCurrentStep(0);
    setErrors({});
    setIncompleteInputs({});
  }, [submitting, loading, initialData]);

  const handleCancel = () => {
    if (submitting || loading || (confirmReset && !confirmReset())) return;
    handleDiscardDraft();
    clearErrors();
    onCancel();
  };

  // ── totalSpaceSqft list helpers ─────────────────────────────────────────────

  const addSpace = () => set('totalSpaceSqft')([...(values.totalSpaceSqft || []), '']);
  const removeSpace = (i) => set('totalSpaceSqft')(values.totalSpaceSqft.filter((_, idx) => idx !== i));
  const setSpace = (i, v) => {
    const next = [...values.totalSpaceSqft];
    next[i] = v === '' ? '' : Number(v);
    set('totalSpaceSqft')(next);
  };

  // ── Layout helpers ──────────────────────────────────────────────────────────

  const m = isMobile;
  const row = (children) => (
    <div className="form-row">{children}</div>
  );
  const col = (children, half = false) => (
    <div className={half && !m ? 'form-col form-col--half' : 'form-col'}>
      {children}
    </div>
  );

  if (!visible) return null;

  return (
    <div className={`warehouse-form-modal${m ? ' is-mobile' : ''}${keyboardOpen ? ' has-virtual-keyboard' : ''}${currentStep === 6 ? ' is-scout-notes' : ''}`}>
      <div className={`warehouse-form-shell${loading || submitting ? ' is-busy' : ''}`}>
        {(loading || submitting) && (
          <div className="warehouse-form-overlay" aria-live="polite" aria-busy="true">
            <FormSpinner
              large={m}
              tip={submitting ? 'Saving warehouse...' : 'Loading...'}
            />
          </div>
        )}
        <form className="warehouse-form-inner" onSubmit={handleSubmit} noValidate>
          {draftRestored && (
            <div className="warehouse-form-draft-banner" role="status">
              <span>Restored unsaved draft from your last session.</span>
              <button
                type="button"
                className="warehouse-form-draft-banner__dismiss"
                onClick={() => setDraftRestored(false)}
              >
                Keep
              </button>
              <button
                type="button"
                className="warehouse-form-draft-banner__discard"
                onClick={handleDiscardDraft}
              >
                Discard draft
              </button>
            </div>
          )}
          <FormSteps
            steps={formSteps}
            current={currentStep}
            isMobile={m}
            onStepClick={handleStepClick}
            canNavigateToStep={canNavigateToStep}
            showMobileTitle={currentStep !== 6}
          />

          {/* ── Owner Details ───────────────────────────────────── */}
          <div className={currentStep === 0 ? '' : 'step-hidden'}>
            <Section title="Owner Details">
              {row(<>
                {col(
                  <Field label="Listing Type" required error={errors.listing_type}>
                    <SelectInput mobile={m} value={values.listing_type} onChange={set('listing_type')} placeholder="Select listing type" options={['Rent', 'Sale']} data-field="listing_type" />
                  </Field>,
                  true)}
                {col(
                  <Field label="Warehouse Owner Type">
                    <SelectInput mobile={m} value={values.warehouseOwnerType} onChange={set('warehouseOwnerType')} placeholder="Select owner type" options={OWNER_TYPES} data-field="warehouseOwnerType" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Owner Company Name" tooltip="Please specify details of company / 3PL.">
                    <TextInput mobile={m} value={values.ownerCompanyName} onChange={set('ownerCompanyName')} placeholder="Company name" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Contact Person" required error={errors.contactPerson}>
                    <TextInput mobile={m} value={values.contactPerson} onChange={set('contactPerson')} placeholder="Contact person name" autoComplete="name" data-field="contactPerson" />
                  </Field>,
                  true)}
                {col(
                  <PhoneField field="contactNumber" label="Contact Number" required value={values.contactNumber} onChange={set('contactNumber')} error={errors.contactNumber} />,
                  true)}
              </>)}

              {row(<>
                {col(
                  <PhoneField field="alt_phone_number" label="Alternate Phone Number" value={values.alt_phone_number} onChange={set('alt_phone_number')} error={errors.alt_phone_number} />,
                  true)}
                {col(
                  <Field label="Owner Alternate POC">
                    <TextInput mobile={m} value={values.ownerAltPoc} onChange={set('ownerAltPoc')} placeholder="Alternate point of contact" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Is Broker">
                    <ToggleSwitch checked={values.isBroker === true || values.isBroker === 'true' || values.isBroker === 'Yes'} onChange={(v) => set('isBroker')(v ? 'Yes' : 'No')} />
                  </Field>,
                  true)}
                {col(
                  <Field label="Is Builder">
                    <ToggleSwitch checked={values.is_builder} onChange={set('is_builder')} />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Owner Warmth" tooltip="Rate the owner's personality. Green = positive and collaborative; Yellow = neutral; Red = hard to deal with.">
                    <SelectInput mobile={m} value={values.owner_warmnth} onChange={set('owner_warmnth')} placeholder="Select owner warmth" options={OWNER_WARMTH_OPTIONS} />
                  </Field>,
                  true)}
                {col(
                  <Field label="Owner of Multiple Sites">
                    <SelectInput mobile={m} value={values.owner_of_multiple_sites} onChange={set('owner_of_multiple_sites')} placeholder="Select Yes / No" options={['Yes', 'No']} />
                  </Field>,
                  true)}
              </>)}

              {row(
                col(
                  <Field label="Employee ID" required error={errors.uploadedBy} tooltip="Enter your Employee ID (empid) — this is used to authenticate your scout session.">
                    <TextInput mobile={m} value={values.uploadedBy} onChange={set('uploadedBy')} placeholder="e.g. VBHIWH" data-field="uploadedBy" />
                  </Field>,
                  true)
              )}
            </Section>
          </div>

          {/* ── Location Details ────────────────────────────────── */}
          <div className={currentStep === 1 ? '' : 'step-hidden'}>
            <Section title="Location Details">
              <Field label="Address" required error={errors.address} tooltip="Please mention the locality, but not the exact address.">
                <TextAreaInput mobile={m} value={values.address} onChange={set('address')} placeholder="Enter locality" rows={m ? 3 : 2} data-field="address" />
              </Field>

              {row(<>
                {col(
                  <Field label="State" required error={errors.state}>
                    <ComboBox mobile={m} value={values.state} onChange={setStateField} options={INDIA_STATES} placeholder="Select state" data-field="state" />
                  </Field>,
                  true)}
                {col(
                  <Field label="City" required error={errors.city}>
                    <ComboBox mobile={m} value={values.city} onChange={set('city')} options={INDIA_STATE_CITIES[values.state] || []} placeholder="Select city" disabled={!values.state} data-field="city" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Postal Code">
                    <TextInput mobile={m} value={values.postalCode} onChange={set('postalCode')} placeholder="Postal code" inputMode="numeric" autoComplete="postal-code" />
                  </Field>,
                  true)}
              </>)}

              <Field label="Google Location URL" required error={errors.googleLocation} htmlFor="scout-google-location">
                <TextInput mobile={m} value={values.googleLocation} onChange={set('googleLocation')} placeholder="Paste a Google Maps place or pin link" type="url" id="scout-google-location" data-field="googleLocation" />
              </Field>

              {row(<>
                {col(
                  <MeasurementField field="distance_from_highway" value={values.distance_from_highway} onChange={set('distance_from_highway')} error={errors.distance_from_highway} />,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField field="approachRoadWidth" value={values.approachRoadWidth} onChange={set('approachRoadWidth')} error={errors.approachRoadWidth} />,
                  true)}
                {col(
                  <Field label="Land Type" required error={errors.landType} htmlFor="scout-land-type">
                    <SelectInput mobile={m} value={values.landType} onChange={set('landType')} placeholder="Select land type" options={LAND_TYPES} id="scout-land-type" data-field="landType" />
                  </Field>,
                  true)}
              </>)}

              {row(
                col(
                  <Field label="Pollution Zone">
                    <SelectInput mobile={m} value={values.pollutionZone} onChange={set('pollutionZone')} placeholder="Select pollution zone" options={POLLUTION_ZONES} />
                  </Field>,
                  true)
              )}
            </Section>
          </div>

          {/* ── Warehouse Technical Specifications ──────────────── */}
          <div className={currentStep === 2 ? '' : 'step-hidden'}>
            <Section title="Warehouse Technical Specifications">
              {row(
                col(
                  <Field label="Warehouse Type" required error={errors.warehouseType} tooltip="Please mention PEB / RCC / Shed. Use 'Shed' for old-style godowns.">
                    <SelectInput mobile={m} value={values.warehouseType} onChange={set('warehouseType')} placeholder="Select warehouse type" options={WAREHOUSE_TYPES} data-field="warehouseType" />
                  </Field>,
                  true)
              )}

              {/* RCC-specific specs. Hidden for other warehouse types, but any values
                  already captured are kept and still submitted. */}
              {values.warehouseType === 'RCC' && (<>
                {row(<>
                  {col(
                    <Field label="Total Number of Floors">
                      <TextInput mobile={m} value={values.totalFloors} onChange={set('totalFloors')} placeholder="e.g. G+3" />
                    </Field>,
                    true)}
                  {col(
                    <Field label="Lift Access">
                      <ToggleSwitch checked={values.liftAccess} onChange={set('liftAccess')} />
                    </Field>,
                    true)}
                </>)}

                {values.liftAccess && (<>
                  {row(<>
                    {col(
                      <Field label="Number of Passenger Lifts">
                        <TextInput mobile={m} value={values.passengerLiftCount} onChange={set('passengerLiftCount')} placeholder="Number of passenger lifts" />
                      </Field>,
                      true)}
                    {col(
                      <Field label="Number of Service Lifts">
                        <TextInput mobile={m} value={values.serviceLiftCount} onChange={set('serviceLiftCount')} placeholder="Number of service lifts" />
                      </Field>,
                      true)}
                  </>)}

                  {row(
                    col(
                      <Field label="Lift Load Capacity" tooltip="Load capacity per lift, e.g. 2 T or 2000 kg.">
                        <TextInput mobile={m} value={values.liftLoadCapacity} onChange={set('liftLoadCapacity')} placeholder="e.g. 2 T" />
                      </Field>,
                      true)
                  )}
                </>)}
              </>)}

              {row(<>
                {col(
                  /* NOTE: 'totalSpaceSqft' from the schema is displayed as "Offered Area" here per user request */
                  <Field label={values.warehouseType === 'RCC' ? 'Offered Area per Floor (sq ft)' : 'Offered Area (sq ft)'} required error={errors.totalSpaceSqft} tooltip="Please mention all kinds of areas offered, including partition possibilities.">
                    {(values.totalSpaceSqft || []).map((v, i) => (
                      <div key={i} className="form-inline-row">
                        <input
                          type="text"
                          className="form-input"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={v ?? ''}
                          onChange={e => setSpace(i, e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="Enter space"
                          data-field="totalSpaceSqft"
                        />
                        {values.totalSpaceSqft.length > 1 && (
                          <button
                            type="button"
                            className="form-icon-btn"
                            onClick={() => removeSpace(i)}
                            aria-label="Remove space value"
                          >
                            −
                          </button>
                        )}
                      </div>
                    ))}
                    <button type="button" onClick={addSpace} className="form-btn form-btn--dashed">
                      + Add Space Value
                    </button>
                  </Field>,
                  true)}
                {col(
                  <Field label="Chargeable Area (sq ft)" error={errors.chargeableArea} tooltip="The billable area used to compute rent.">
                    <TextInput mobile={m} value={values.chargeableArea} onChange={v => set('chargeableArea')(String(v).replace(/[^0-9]/g, ''))} placeholder="Chargeable area" type="text" inputMode="numeric" pattern="[0-9]*" data-field="chargeableArea" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField required={pptRequired('land_parcel_size')} field="land_parcel_size" value={values.land_parcel_size} onChange={set('land_parcel_size')} error={errors.land_parcel_size} />,
                  true)}
                {col(
                  <MeasurementField field="builtup_area" value={values.builtup_area} onChange={set('builtup_area')} error={errors.builtup_area} />,
                  true)}
              </>)}

              {row(
                col(
                  <MeasurementField field="carpet_area" value={values.carpet_area} onChange={set('carpet_area')} error={errors.carpet_area} />,
                  true)
              )}

              {row(col(<MeasurementField field="dimensions" value={values.dimensions} onChange={set('dimensions')} error={errors.dimensions} />))}

              {row(<>
                {col(
                  <MeasurementField required={pptRequired('clearHeightFt')} field="clearHeightFt" value={values.clearHeightFt} onChange={set('clearHeightFt')} error={errors.clearHeightFt} />,
                  true)}
                {col(
                  <MeasurementField field="centreHeight" value={values.centreHeight} onChange={set('centreHeight')} error={errors.centreHeight} />,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField required={pptRequired('plinthHeightFt')} field="plinthHeightFt" value={values.plinthHeightFt} onChange={set('plinthHeightFt')} error={errors.plinthHeightFt} />,
                  true)}
                {col(
                  <Field label="Number of Docks" required={pptRequired('numberOfDocks')} error={errors.numberOfDocks} htmlFor="scout-numberOfDocks">
                    <TextInput data-field="numberOfDocks" aria-label="Number of Docks" aria-invalid={Boolean(errors.numberOfDocks)} id="scout-numberOfDocks" mobile={m} value={values.numberOfDocks} onChange={set('numberOfDocks')} placeholder="Number of docks" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField field="dockDimension" value={values.dockDimension} onChange={set('dockDimension')} error={errors.dockDimension} />,
                  true)}
                {col(
                  <Field label="Canopy Type" required={pptRequired('canopyType')} error={errors.canopyType} htmlFor="scout-canopyType">
                    <SelectInput data-field="canopyType" aria-label="Canopy Type" aria-invalid={Boolean(errors.canopyType)} id="scout-canopyType" mobile={m} value={values.canopyType} onChange={set('canopyType')} options={CANOPY_TYPES} placeholder="Select an option" allowClear />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField field="dockApronLengthFt" value={values.dockApronLengthFt} onChange={set('dockApronLengthFt')} error={errors.dockApronLengthFt} />,
                  true)}
                {col(
                  <Field label="Dock Platform Type">
                    <SelectInput mobile={m} value={values.dockPlatformType} onChange={set('dockPlatformType')} options={DOCK_PLATFORM_TYPES} placeholder="Select an option" allowClear data-field="dockPlatformType" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField field="gateSizeFt" value={values.gateSizeFt} onChange={set('gateSizeFt')} error={errors.gateSizeFt} />,
                  true)}
                {col(
                  <Field label="Setback Area" tooltip="Setback area around the box.">
                    <TextInput mobile={m} value={values.setbackArea} onChange={set('setbackArea')} placeholder="e.g. 5m on all sides" />
                  </Field>,
                  true)}
              </>)}

              <Field label="Other Docking Specs" tooltip="Please mention if cross docks, levellers, or other specs are present.">
                <TextAreaInput mobile={m} value={values.otherDockingSpecs} onChange={set('otherDockingSpecs')} placeholder="Other docking specifications" rows={m ? 3 : 2} />
              </Field>

              {row(
                col(
                  <Field label="Paved Roads inside Warehouse?" tooltip="Are the roads inside the warehouse compound paved?">
                    <ToggleSwitch checked={values.ccRoads === true || values.ccRoads === 'true' || values.ccRoads === 'Yes'} onChange={(v) => set('ccRoads')(v)} />
                  </Field>,
                  true)
              )}

              {row(<>
                {col(
                  <Field label="Flooring Type" required={pptRequired('flooringType')} error={errors.flooringType} htmlFor="scout-flooringType">
                    <SelectInput data-field="flooringType" aria-label="Flooring Type" aria-invalid={Boolean(errors.flooringType)} id="scout-flooringType" mobile={m} value={values.flooringType} onChange={set('flooringType')} options={FLOORING_TYPES} placeholder="Select an option" allowClear />
                  </Field>,
                  true)}
                {col(
                  <MeasurementField required={pptRequired('floorStrengthPerSqm')} field="floorStrengthPerSqm" value={values.floorStrengthPerSqm} onChange={set('floorStrengthPerSqm')} error={errors.floorStrengthPerSqm} />,
                  true)}
              </>)}

              {row(
                col(
                  <VentilationField required={pptRequired('ventilationType')} error={errors.ventilationType} value={values.ventilationType} onChange={set('ventilationType')} />,
                  true)
              )}

              {row(<>
                {col(
                  <Field label="Insulation Present">
                    <ToggleSwitch checked={values.insulationPresent === true || values.insulationPresent === 'true' || values.insulationPresent === 'Yes'} onChange={(v) => set('insulationPresent')(v)} />
                  </Field>,
                  true)}
                {col(
                  <Field label="Insulation Type">
                    <TextInput mobile={m} value={values.insulationType} onChange={set('insulationType')} placeholder="Insulation type" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <MeasurementField field="lightingDetails" value={values.lightingDetails} onChange={set('lightingDetails')} error={errors.lightingDetails} />,
                  true)}
                {col(
                  <MeasurementField required={pptRequired('powerKva')} field="powerKva" value={values.powerKva} onChange={set('powerKva')} error={errors.powerKva} />,
                  true)}
              </>)}

              {row(
                col(
                  <Field label="Water Supply" tooltip="How is water supplied to the site?">
                    <SelectInput mobile={m} value={values.waterSupply} onChange={set('waterSupply')} placeholder="Select water supply" options={WATER_SUPPLY_OPTIONS} />
                  </Field>,
                  true)
              )}

              <Field label="Parking Space Availability">
                <TextAreaInput mobile={m} value={values.parkingDockingSpace} onChange={set('parkingDockingSpace')} placeholder="Mention area for seperate parking if available" rows={m ? 3 : 2} />
              </Field>

              {row(<>
                {col(
                  <WashroomField required={pptRequired('washroom_count')} value={values.washroom_count} onChange={set('washroom_count')} error={errors.washroom_count} />,
                  true)}
                {col(
                  <Field label="Security Features">
                    <TextInput mobile={m} value={values.wallAndSecurityRoom} onChange={set('wallAndSecurityRoom')} placeholder="eg: Security Room, CCTV etc" />
                  </Field>,
                  true)}
              </>)}

              <Field label="Other Specifications">
                <TextAreaInput mobile={m} value={values.otherSpecifications} onChange={set('otherSpecifications')} placeholder="Other specifications" rows={m ? 3 : 2} />
              </Field>
            </Section>
          </div>

          {/* ── Compliances ─────────────────────────────────────── */}
          <div className={currentStep === 3 ? '' : 'step-hidden'}>
            <Section title="Compliances">
              <Field label="Compliances" required={pptRequired('compliances')} error={errors.compliances}>
                <TextAreaInput mobile={m} value={values.compliances} onChange={set('compliances')} placeholder="Please only mention conversion-related and Fire NOC-related status." rows={m ? 3 : 2} />
              </Field>

              {row(<>
                {col(
                  <Field label="Fire Exits">
                    <TextInput mobile={m} value={values.fire_exits} onChange={set('fire_exits')} placeholder="Number of Fire Exits" />
                  </Field>,
                  true)}
                {col(
                  <Field label="Fire NOC Available" required={pptRequired('fireNocAvailable')} error={errors.fireNocAvailable} htmlFor="scout-fireNocAvailable">
                    <SelectInput mobile={m} data-field="fireNocAvailable" aria-label="Fire NOC Available" aria-invalid={Boolean(errors.fireNocAvailable)} id="scout-fireNocAvailable"
                      value={values.fireNocAvailable == null ? '' : values.fireNocAvailable ? 'Yes' : 'No'}
                      onChange={value => set('fireNocAvailable')(value === '' ? null : value === 'Yes')}
                      options={['Yes', 'No']} placeholder="Select Yes or No" allowClear />
                  </Field>,
                  true)}
              </>)}

              {row(
                col(
                  <Field label="Fire Safety Measures" required={pptRequired('fireSafetyMeasures')} error={errors.fireSafetyMeasures} htmlFor="scout-fireSafetyMeasures">
                    <TextInput data-field="fireSafetyMeasures" aria-label="Fire Safety Measures" aria-invalid={Boolean(errors.fireSafetyMeasures)} id="scout-fireSafetyMeasures" mobile={m} value={values.fireSafetyMeasures} onChange={set('fireSafetyMeasures')} placeholder="eg: Hydrants, Sprinklers etc" />
                  </Field>,
                  true)
              )}

              {row(<>
                {col(
                  <Field label="Fire Compliance Certification Type" tooltip="E.g. in Bangalore there is Fire Advisory, or Fire NOC.">
                    <TextInput mobile={m} value={values.fire_compliance_cert_type} onChange={set('fire_compliance_cert_type')} placeholder="Fire Compliance Certifications" />
                  </Field>,
                  true)}
                {col(
                  <Field label="Vaastu Compliance">
                    <ToggleSwitch checked={values.vaastuCompliance} onChange={set('vaastuCompliance')} />
                  </Field>,
                  true)}
              </>)}

            </Section>
          </div>

          {/* ── Commercials ─────────────────────────────────────── */}
          <div className={currentStep === 4 ? '' : 'step-hidden'}>
            <Section title="Commercials">
              {row(
                col(
                  <Field label="Rate per sq ft" required={pptRequired('ratePerSqft')} error={errors.ratePerSqft}>
                    <TextInput mobile={m} value={values.ratePerSqft} onChange={set('ratePerSqft')} placeholder="Rate per sq ft" data-field="ratePerSqft" />
                  </Field>,
                  true)
              )}

              {row(
                col(
                  <Field label="CAM" tooltip="Common Area Maintenance charges.">
                    <TextInput mobile={m} value={values.cam} onChange={set('cam')} placeholder="CAM charges" />
                  </Field>,
                  true)
              )}

            </Section>

            <Section title="Availability">
              {row(<>
                {col(
                  <Field label="Availability" htmlFor={readinessId + '-availability'}
                    tooltip="Select Yes if the space can be booked now or within the next 6 months; otherwise select No.">
                    <SelectInput id={readinessId + '-availability'} mobile={m} value={values.availability} onChange={set('availability')}
                      options={['Yes', 'No']} placeholder="Select availability" data-field="availability" />
                  </Field>,
                  true)}
                {col(
                  <Field label="Availability last reviewed" htmlFor={readinessId + '-reviewed'} error={errors.availabilityLastReviewedOn}>
                    {/* A changed answer also resets any unfinished native date segments. */}
                    <TextInput key={normalizeAvailability(values.availability)} id={readinessId + '-reviewed'} type="date" value={values.availabilityLastReviewedOn}
                      onChange={set('availabilityLastReviewedOn')} max={todayInIndia()} data-field="availabilityLastReviewedOn"
                      onInput={trackInputValidity} onKeyUp={trackInputValidity} onBlur={trackInputValidity}
                      aria-invalid={!!errors.availabilityLastReviewedOn} aria-describedby={readinessId + '-reviewed-help'} />
                    <p id={readinessId + '-reviewed-help'} style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                      Select the date availability was last checked. Past dates are allowed.
                    </p>
                    {values.availabilityLastReviewedOn && dateInputValue(availabilitySnapshot?.availabilityLastReviewedOn)
                      && values.availabilityLastReviewedOn < dateInputValue(availabilitySnapshot.availabilityLastReviewedOn) && (
                      <p role="status" className="form-warning">
                        This replaces a more recent review date. Check that you are correcting the recorded date.
                      </p>
                    )}
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Handover Type" htmlFor={readinessId + '-handover-type'} error={errors.handoverType}
                    tooltip="Fixed: a handover date. Variable: time needed after the letter of intent is signed.">
                    <SelectInput id={readinessId + '-handover-type'} value={values.handoverType} onChange={set('handoverType')}
                      options={HANDOVER_TYPE_OPTIONS} placeholder="Select handover type" data-field="handoverType"
                      aria-invalid={!!errors.handoverType} />
                    <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                      {values.handoverType === 'Variable'
                        ? 'Enter the time needed after the letter of intent is signed.'
                        : 'Enter the date the warehouse can be handed over.'}
                    </p>
                  </Field>,
                  true)}
                {values.handoverType !== 'Variable' && col(
                  <Field label="Handover Date" required={pptRequired('handoverDate')} htmlFor={readinessId + '-handover-date'} error={errors.handoverDate}>
                    <TextInput id={readinessId + '-handover-date'} type="date" value={values.handoverDate}
                      onChange={set('handoverDate')} data-field="handoverDate"
                      onInput={trackInputValidity} onKeyUp={trackInputValidity} onBlur={trackInputValidity}
                      aria-invalid={!!errors.handoverDate} />
                  </Field>,
                  true)}
              </>)}

              {values.handoverType === 'Variable' && row(<>
                {col(
                  <Field label="Handover Lead Time" required={pptRequired('handoverLeadValue')} htmlFor={readinessId + '-lead-value'} error={errors.handoverLeadValue}>
                    <TextInput id={readinessId + '-lead-value'} type="number" inputMode="numeric" min="1" max="120" step="1"
                      value={values.handoverLeadValue} onChange={set('handoverLeadValue')} placeholder="e.g. 2"
                      data-field="handoverLeadValue" onInput={trackInputValidity} onBlur={trackInputValidity}
                      aria-invalid={!!errors.handoverLeadValue} />
                  </Field>,
                  true)}
                {col(
                  <Field label="Handover Lead-time Unit" required={pptRequired('handoverLeadUnit')} htmlFor={readinessId + '-lead-unit'} error={errors.handoverLeadUnit}>
                    <SelectInput id={readinessId + '-lead-unit'} value={values.handoverLeadUnit} onChange={set('handoverLeadUnit')}
                      options={HANDOVER_UNIT_OPTIONS} placeholder="Select unit" data-field="handoverLeadUnit" />
                  </Field>,
                  true)}
              </>)}

              {row(<>
                {col(
                  <Field label="Lock-in Date" htmlFor={readinessId + '-lock-in'} error={errors.lockInDate}
                    tooltip="If availability is No, enter when the current lock-in or agreement ends and the warehouse could become available.">
                    <TextInput id={readinessId + '-lock-in'} type="date" value={values.lockInDate}
                      onChange={set('lockInDate')} data-field="lockInDate"
                      onInput={trackInputValidity} onKeyUp={trackInputValidity} onBlur={trackInputValidity}
                      aria-invalid={!!errors.lockInDate} />
                  </Field>,
                  true)}
                {col(
                  <Field label="Construction Status" htmlFor={readinessId + '-status'}
                    tooltip="The building's construction status, regardless of whether it is occupied.">
                    <SelectInput id={readinessId + '-status'} value={values.status} onChange={set('status')}
                      options={STATUS_OPTIONS} allowClear placeholder="Not recorded" data-field="status" />
                  </Field>,
                  true)}
              </>)}
            </Section>
          </div>

          {/* ── Media ────────────────────────────────────────── */}
          <div className={currentStep === 5 ? '' : 'step-hidden'}>
            <Section title="Media">
              <Field label="Upload Files, Layout, Images and Videos">
                <FileUpload value={values.media} onChange={set('media')} onUploadingChange={setMediaUploading} uploadedBy={values.uploadedBy} />
              </Field>
            </Section>
          </div>

          {/* ── Scout Notes ──────────────────────────────────── */}
          <div className={currentStep === 6 ? '' : 'step-hidden'}>
            <Section title="Scout Notes">
              {/* Above the notes box: it is a quick tap-through, whereas the
                  notes field invites a pause to write, and anything placed
                  after it tends to be missed. */}
              <Field label="Suitable For">
                <TagSelect
                  value={values.suitableFor}
                  onChange={set('suitableFor')}
                  options={SUITABLE_FOR_OPTIONS}
                />
              </Field>
              <Field label="Notes">
                <div className="scout-notes-area">
                  <TextAreaInput
                    mobile={m}
                    value={values.scoutNotes}
                    onChange={set('scoutNotes')}
                    placeholder="Extra notes from the visit — field observations, client suitability, or anything else worth mentioning."
                    rows={m ? 10 : 8}
                  />
                </div>
              </Field>
            </Section>
          </div>

          {/* ── Actions ─────────────────────────────────────────── */}
          {mediaUploading && currentStep === formSteps.length - 1 && (
            <div className="warehouse-form-upload-warning" role="status">
              Media is still uploading — submit will be enabled once it completes.
            </div>
          )}
          {/* --no-prev is set explicitly rather than relying on :has(), so the
              grid collapses to a single full-width Next on the first step in
              every browser rather than leaving an empty cell. */}
          <div className={
            m
              ? `form-actions form-actions--stack${currentStep > 0 ? '' : ' form-actions--no-prev'}`
              : 'form-actions'
          }>
            <button type="button" className="form-btn form-btn--ghost form-btn--cancel" onClick={handleCancel}>
              Cancel
            </button>
            {currentStep > 0 && (
              <button type="button" className="form-btn form-btn--ghost form-btn--prev" onClick={handlePrev}>
                Previous
              </button>
            )}
            {currentStep < formSteps.length - 1 && (
              <button key="next-btn" type="button" className="form-btn form-btn--primary" onClick={handleNext}>
                Next
              </button>
            )}
            {currentStep === formSteps.length - 1 && (
              <button
                key="submit-btn"
                type="submit"
                className="form-btn form-btn--primary"
                disabled={loading || submitting || mediaUploading || !submitReady}
                title={mediaUploading ? 'Waiting for media uploads to finish' : !submitReady ? 'Wait a moment...' : undefined}
              >
                {submitting
                  ? (m ? 'Saving...' : 'Saving')
                  : mediaUploading
                    ? 'Uploading media…'
                    : `${initialData ? 'Update' : 'Create'} Warehouse`}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default WarehouseForm;
