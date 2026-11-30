"""
Comprehensive India Geographical Gazetteer and Location Service
Includes administrative states, union territories, agricultural districts, taluks/tehsils,
major agricultural villages, pin codes, and coordinate parsing for nationwide search.
"""
from typing import List, Dict, Any, Optional
import re
import math


# India States & Union Territories with centroid coordinates & bounding boxes
INDIA_STATES: List[Dict[str, Any]] = [
    {"name": "Andhra Pradesh", "category": "state", "lat": 15.9129, "lon": 79.7400, "state": "Andhra Pradesh", "bbox": [12.6, 19.9, 76.7, 84.8]},
    {"name": "Arunachal Pradesh", "category": "state", "lat": 28.2180, "lon": 94.7278, "state": "Arunachal Pradesh", "bbox": [26.4, 29.5, 91.5, 97.4]},
    {"name": "Assam", "category": "state", "lat": 26.2006, "lon": 92.9376, "state": "Assam", "bbox": [24.1, 28.2, 89.7, 96.0]},
    {"name": "Bihar", "category": "state", "lat": 25.0961, "lon": 85.3131, "state": "Bihar", "bbox": [24.2, 27.5, 83.3, 88.3]},
    {"name": "Chhattisgarh", "category": "state", "lat": 21.2787, "lon": 81.8661, "state": "Chhattisgarh", "bbox": [17.8, 24.1, 80.2, 84.4]},
    {"name": "Goa", "category": "state", "lat": 15.2993, "lon": 74.1240, "state": "Goa", "bbox": [14.8, 15.8, 73.6, 74.4]},
    {"name": "Gujarat", "category": "state", "lat": 22.2587, "lon": 71.1924, "state": "Gujarat", "bbox": [20.1, 24.7, 68.1, 74.5]},
    {"name": "Haryana", "category": "state", "lat": 29.0588, "lon": 76.0856, "state": "Haryana", "bbox": [27.6, 30.9, 74.4, 77.6]},
    {"name": "Himachal Pradesh", "category": "state", "lat": 31.1048, "lon": 77.1734, "state": "Himachal Pradesh", "bbox": [30.3, 33.2, 75.7, 79.0]},
    {"name": "Jharkhand", "category": "state", "lat": 23.6102, "lon": 85.2799, "state": "Jharkhand", "bbox": [21.9, 25.3, 83.3, 87.9]},
    {"name": "Karnataka", "category": "state", "lat": 15.3173, "lon": 75.7139, "state": "Karnataka", "bbox": [11.5, 18.5, 74.0, 78.6]},
    {"name": "Kerala", "category": "state", "lat": 10.8505, "lon": 76.2711, "state": "Kerala", "bbox": [8.2, 12.8, 74.8, 77.5]},
    {"name": "Madhya Pradesh", "category": "state", "lat": 22.9734, "lon": 78.6569, "state": "Madhya Pradesh", "bbox": [21.1, 26.9, 74.0, 82.8]},
    {"name": "Maharashtra", "category": "state", "lat": 19.7515, "lon": 75.7139, "state": "Maharashtra", "bbox": [15.6, 22.0, 72.6, 80.9]},
    {"name": "Manipur", "category": "state", "lat": 24.6637, "lon": 93.9063, "state": "Manipur", "bbox": [23.8, 25.7, 93.0, 94.8]},
    {"name": "Meghalaya", "category": "state", "lat": 25.4670, "lon": 91.3662, "state": "Meghalaya", "bbox": [25.0, 26.1, 89.8, 92.8]},
    {"name": "Mizoram", "category": "state", "lat": 23.1645, "lon": 92.9376, "state": "Mizoram", "bbox": [21.9, 24.5, 92.2, 93.4]},
    {"name": "Nagaland", "category": "state", "lat": 26.1584, "lon": 94.5624, "state": "Nagaland", "bbox": [25.2, 27.0, 93.3, 95.2]},
    {"name": "Odisha", "category": "state", "lat": 20.9517, "lon": 85.0985, "state": "Odisha", "bbox": [17.8, 22.6, 81.4, 87.5]},
    {"name": "Punjab", "category": "state", "lat": 31.1471, "lon": 75.3412, "state": "Punjab", "bbox": [29.5, 32.5, 73.9, 76.9]},
    {"name": "Rajasthan", "category": "state", "lat": 27.0238, "lon": 74.2179, "state": "Rajasthan", "bbox": [23.0, 30.2, 69.5, 78.3]},
    {"name": "Sikkim", "category": "state", "lat": 27.5330, "lon": 88.5122, "state": "Sikkim", "bbox": [27.1, 28.1, 88.0, 88.9]},
    {"name": "Tamil Nadu", "category": "state", "lat": 11.1271, "lon": 78.6569, "state": "Tamil Nadu", "bbox": [8.1, 13.6, 76.2, 80.3]},
    {"name": "Telangana", "category": "state", "lat": 18.1124, "lon": 79.0193, "state": "Telangana", "bbox": [15.8, 19.9, 77.2, 81.8]},
    {"name": "Tripura", "category": "state", "lat": 23.9408, "lon": 91.9882, "state": "Tripura", "bbox": [22.9, 24.5, 91.1, 92.3]},
    {"name": "Uttar Pradesh", "category": "state", "lat": 26.8467, "lon": 80.9462, "state": "Uttar Pradesh", "bbox": [23.8, 30.4, 77.1, 84.6]},
    {"name": "Uttarakhand", "category": "state", "lat": 30.0668, "lon": 79.0193, "state": "Uttarakhand", "bbox": [28.7, 31.5, 77.6, 81.0]},
    {"name": "West Bengal", "category": "state", "lat": 22.9868, "lon": 87.8550, "state": "West Bengal", "bbox": [21.5, 27.2, 85.8, 89.9]},
    {"name": "Jammu and Kashmir", "category": "union_territory", "lat": 33.7782, "lon": 76.5762, "state": "Jammu and Kashmir", "bbox": [32.3, 35.5, 73.8, 77.8]},
    {"name": "Ladakh", "category": "union_territory", "lat": 34.1526, "lon": 77.5771, "state": "Ladakh", "bbox": [32.3, 36.0, 75.5, 80.5]},
    {"name": "Delhi", "category": "union_territory", "lat": 28.7041, "lon": 77.1025, "state": "Delhi", "bbox": [28.4, 28.9, 76.8, 77.3]},
    {"name": "Puducherry", "category": "union_territory", "lat": 11.9416, "lon": 79.8083, "state": "Puducherry", "bbox": [11.8, 12.1, 79.7, 79.9]},
    {"name": "Chandigarh", "category": "union_territory", "lat": 30.7333, "lon": 76.7794, "state": "Chandigarh", "bbox": [30.6, 30.8, 76.7, 76.9]},
]

# Major Agricultural Districts, Taluks, Rural Hubs & Agronomic centers across all Indian regions
INDIA_LOCALITIES: List[Dict[str, Any]] = [
    # Tamil Nadu
    {"name": "Coimbatore", "category": "district", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 11.0168, "lon": 76.9558, "pincode": "641001"},
    {"name": "Pollachi", "category": "taluk", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 10.6582, "lon": 77.0094, "pincode": "642001"},
    {"name": "Mettupalayam", "category": "taluk", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 11.2996, "lon": 76.9458, "pincode": "641301"},
    {"name": "Sulur", "category": "taluk", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 11.0264, "lon": 77.1264, "pincode": "641402"},
    {"name": "Kinathukadavu", "category": "village", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 10.8242, "lon": 76.9922, "pincode": "642109"},
    {"name": "Thondamuthur", "category": "village", "district": "Coimbatore", "state": "Tamil Nadu", "lat": 10.9982, "lon": 76.8378, "pincode": "641109"},
    {"name": "Erode", "category": "district", "district": "Erode", "state": "Tamil Nadu", "lat": 11.3410, "lon": 77.7172, "pincode": "638001"},
    {"name": "Gobichettipalayam", "category": "taluk", "district": "Erode", "state": "Tamil Nadu", "lat": 11.4549, "lon": 77.4372, "pincode": "638452"},
    {"name": "Bhavani", "category": "taluk", "district": "Erode", "state": "Tamil Nadu", "lat": 11.4501, "lon": 77.6833, "pincode": "638301"},
    {"name": "Thanjavur", "category": "district", "district": "Thanjavur", "state": "Tamil Nadu", "lat": 10.7870, "lon": 79.1378, "pincode": "613001"},
    {"name": "Kumbakonam", "category": "taluk", "district": "Thanjavur", "state": "Tamil Nadu", "lat": 10.9602, "lon": 79.3845, "pincode": "612001"},
    {"name": "Tiruchirappalli", "category": "district", "district": "Tiruchirappalli", "state": "Tamil Nadu", "lat": 10.7905, "lon": 78.7047, "pincode": "620001"},
    {"name": "Madurai", "category": "district", "district": "Madurai", "state": "Tamil Nadu", "lat": 9.9252, "lon": 78.1198, "pincode": "625001"},
    {"name": "Salem", "category": "district", "district": "Salem", "state": "Tamil Nadu", "lat": 11.6643, "lon": 78.1460, "pincode": "636001"},
    {"name": "Attur", "category": "taluk", "district": "Salem", "state": "Tamil Nadu", "lat": 11.5976, "lon": 78.5994, "pincode": "636102"},
    {"name": "Dindigul", "category": "district", "district": "Dindigul", "state": "Tamil Nadu", "lat": 10.3673, "lon": 77.9803, "pincode": "624001"},
    {"name": "Oddanchatram", "category": "taluk", "district": "Dindigul", "state": "Tamil Nadu", "lat": 10.4851, "lon": 77.7478, "pincode": "624619"},
    {"name": "Tirunelveli", "category": "district", "district": "Tirunelveli", "state": "Tamil Nadu", "lat": 8.7139, "lon": 77.7567, "pincode": "627001"},
    {"name": "Theni", "category": "district", "district": "Theni", "state": "Tamil Nadu", "lat": 10.0104, "lon": 77.4768, "pincode": "625531"},
    {"name": "Cumbum", "category": "taluk", "district": "Theni", "state": "Tamil Nadu", "lat": 9.7349, "lon": 77.2818, "pincode": "625516"},
    {"name": "Tiruppur", "category": "district", "district": "Tiruppur", "state": "Tamil Nadu", "lat": 11.1085, "lon": 77.3411, "pincode": "641601"},
    {"name": "Dharapuram", "category": "taluk", "district": "Tiruppur", "state": "Tamil Nadu", "lat": 10.7303, "lon": 77.5258, "pincode": "638656"},
    {"name": "Udumalaipettai", "category": "taluk", "district": "Tiruppur", "state": "Tamil Nadu", "lat": 10.5847, "lon": 77.2472, "pincode": "642126"},
    {"name": "Namakkal", "category": "district", "district": "Namakkal", "state": "Tamil Nadu", "lat": 11.2189, "lon": 78.1674, "pincode": "637001"},
    {"name": "Tiruchengode", "category": "taluk", "district": "Namakkal", "state": "Tamil Nadu", "lat": 11.3787, "lon": 77.8931, "pincode": "637211"},
    {"name": "Karur", "category": "district", "district": "Karur", "state": "Tamil Nadu", "lat": 10.9601, "lon": 78.0766, "pincode": "639001"},
    {"name": "Tiruvarur", "category": "district", "district": "Tiruvarur", "state": "Tamil Nadu", "lat": 10.7661, "lon": 79.6344, "pincode": "610001"},
    {"name": "Nagapattinam", "category": "district", "district": "Nagapattinam", "state": "Tamil Nadu", "lat": 10.7672, "lon": 79.8449, "pincode": "611001"},
    {"name": "Cuddalore", "category": "district", "district": "Cuddalore", "state": "Tamil Nadu", "lat": 11.7480, "lon": 79.7714, "pincode": "607001"},
    {"name": "Villupuram", "category": "district", "district": "Villupuram", "state": "Tamil Nadu", "lat": 11.9401, "lon": 79.4861, "pincode": "605602"},
    {"name": "Tiruvannamalai", "category": "district", "district": "Tiruvannamalai", "state": "Tamil Nadu", "lat": 12.2253, "lon": 79.0747, "pincode": "606601"},
    {"name": "Vellore", "category": "district", "district": "Vellore", "state": "Tamil Nadu", "lat": 12.9165, "lon": 79.1325, "pincode": "632001"},
    {"name": "Kanchipuram", "category": "district", "district": "Kanchipuram", "state": "Tamil Nadu", "lat": 12.8342, "lon": 79.7036, "pincode": "631501"},
    {"name": "Chennai", "category": "city", "district": "Chennai", "state": "Tamil Nadu", "lat": 13.0827, "lon": 80.2707, "pincode": "600001"},

    # Karnataka
    {"name": "Bengaluru", "category": "city", "district": "Bengaluru Urban", "state": "Karnataka", "lat": 12.9716, "lon": 77.5946, "pincode": "560001"},
    {"name": "Mandya", "category": "district", "district": "Mandya", "state": "Karnataka", "lat": 12.5244, "lon": 76.8958, "pincode": "571401"},
    {"name": "Maddur", "category": "taluk", "district": "Mandya", "state": "Karnataka", "lat": 12.5844, "lon": 77.0450, "pincode": "571428"},
    {"name": "Pandavapura", "category": "taluk", "district": "Mandya", "state": "Karnataka", "lat": 12.4939, "lon": 76.6695, "pincode": "571434"},
    {"name": "Mysuru", "category": "district", "district": "Mysuru", "state": "Karnataka", "lat": 12.2958, "lon": 76.6394, "pincode": "570001"},
    {"name": "Nanjangud", "category": "taluk", "district": "Mysuru", "state": "Karnataka", "lat": 12.1189, "lon": 76.6806, "pincode": "571301"},
    {"name": "Hassan", "category": "district", "district": "Hassan", "state": "Karnataka", "lat": 13.0033, "lon": 76.1004, "pincode": "573201"},
    {"name": "Channarayapatna", "category": "taluk", "district": "Hassan", "state": "Karnataka", "lat": 12.9056, "lon": 76.3911, "pincode": "573116"},
    {"name": "Belagavi", "category": "district", "district": "Belagavi", "state": "Karnataka", "lat": 15.8497, "lon": 74.4977, "pincode": "590001"},
    {"name": "Gokak", "category": "taluk", "district": "Belagavi", "state": "Karnataka", "lat": 16.1667, "lon": 74.8333, "pincode": "591307"},
    {"name": "Dharwad", "category": "district", "district": "Dharwad", "state": "Karnataka", "lat": 15.4589, "lon": 75.0078, "pincode": "580001"},
    {"name": "Hubballi", "category": "city", "district": "Dharwad", "state": "Karnataka", "lat": 15.3647, "lon": 75.1240, "pincode": "580020"},
    {"name": "Shivamogga", "category": "district", "district": "Shivamogga", "state": "Karnataka", "lat": 13.9299, "lon": 75.5681, "pincode": "577201"},
    {"name": "Thirthahalli", "category": "taluk", "district": "Shivamogga", "state": "Karnataka", "lat": 13.6931, "lon": 75.2447, "pincode": "577432"},
    {"name": "Tumakuru", "category": "district", "district": "Tumakuru", "state": "Karnataka", "lat": 13.3422, "lon": 77.1017, "pincode": "572101"},
    {"name": "Chikkamagaluru", "category": "district", "district": "Chikkamagaluru", "state": "Karnataka", "lat": 13.3161, "lon": 75.7720, "pincode": "577101"},
    {"name": "Koppal", "category": "district", "district": "Koppal", "state": "Karnataka", "lat": 15.3551, "lon": 76.1557, "pincode": "583231"},
    {"name": "Bagalkote", "category": "district", "district": "Bagalkote", "state": "Karnataka", "lat": 16.1875, "lon": 75.6989, "pincode": "587101"},
    {"name": "Vijayapura", "category": "district", "district": "Vijayapura", "state": "Karnataka", "lat": 16.8302, "lon": 75.7100, "pincode": "586101"},
    {"name": "Kalaburagi", "category": "district", "district": "Kalaburagi", "state": "Karnataka", "lat": 17.3297, "lon": 76.8343, "pincode": "585101"},
    {"name": "Raichur", "category": "district", "district": "Raichur", "state": "Karnataka", "lat": 16.2120, "lon": 77.3439, "pincode": "584101"},
    {"name": "Sindhanur", "category": "taluk", "district": "Raichur", "state": "Karnataka", "lat": 15.7667, "lon": 76.7667, "pincode": "584128"},
    {"name": "Ballari", "category": "district", "district": "Ballari", "state": "Karnataka", "lat": 15.1394, "lon": 76.9214, "pincode": "583101"},
    {"name": "Kolar", "category": "district", "district": "Kolar", "state": "Karnataka", "lat": 13.1378, "lon": 78.1291, "pincode": "563101"},
    {"name": "Chikkaballapura", "category": "district", "district": "Chikkaballapura", "state": "Karnataka", "lat": 13.4325, "lon": 77.7275, "pincode": "562101"},

    # Andhra Pradesh & Telangana
    {"name": "Guntur", "category": "district", "district": "Guntur", "state": "Andhra Pradesh", "lat": 16.3067, "lon": 80.4365, "pincode": "522002"},
    {"name": "Tenali", "category": "taluk", "district": "Guntur", "state": "Andhra Pradesh", "lat": 16.2437, "lon": 80.6400, "pincode": "522201"},
    {"name": "Krishna", "category": "district", "district": "Krishna", "state": "Andhra Pradesh", "lat": 16.1837, "lon": 81.1377, "pincode": "521001"},
    {"name": "Vijayawada", "category": "city", "district": "NTR", "state": "Andhra Pradesh", "lat": 16.5062, "lon": 80.6480, "pincode": "520001"},
    {"name": "West Godavari", "category": "district", "district": "West Godavari", "state": "Andhra Pradesh", "lat": 16.7107, "lon": 81.0952, "pincode": "534001"},
    {"name": "Bhimavaram", "category": "taluk", "district": "West Godavari", "state": "Andhra Pradesh", "lat": 16.5449, "lon": 81.5212, "pincode": "534201"},
    {"name": "East Godavari", "category": "district", "district": "East Godavari", "state": "Andhra Pradesh", "lat": 17.0005, "lon": 81.8040, "pincode": "533101"},
    {"name": "Rajahmundry", "category": "city", "district": "East Godavari", "state": "Andhra Pradesh", "lat": 17.0005, "lon": 81.8040, "pincode": "533101"},
    {"name": "Anantapur", "category": "district", "district": "Anantapur", "state": "Andhra Pradesh", "lat": 14.6819, "lon": 77.6006, "pincode": "515001"},
    {"name": "Dharmavaram", "category": "taluk", "district": "Sri Sathya Sai", "state": "Andhra Pradesh", "lat": 14.4137, "lon": 77.7225, "pincode": "515671"},
    {"name": "Kurnool", "category": "district", "district": "Kurnool", "state": "Andhra Pradesh", "lat": 15.8281, "lon": 78.0373, "pincode": "518001"},
    {"name": "Nandyal", "category": "district", "district": "Nandyal", "state": "Andhra Pradesh", "lat": 15.4886, "lon": 78.4836, "pincode": "518501"},
    {"name": "Hyderabad", "category": "city", "district": "Hyderabad", "state": "Telangana", "lat": 17.3850, "lon": 78.4867, "pincode": "500001"},
    {"name": "Warangal", "category": "district", "district": "Warangal", "state": "Telangana", "lat": 17.9689, "lon": 79.5941, "pincode": "506001"},
    {"name": "Karimnagar", "category": "district", "district": "Karimnagar", "state": "Telangana", "lat": 18.4386, "lon": 79.1288, "pincode": "505001"},
    {"name": "Nizamabad", "category": "district", "district": "Nizamabad", "state": "Telangana", "lat": 18.6725, "lon": 78.0941, "pincode": "503001"},
    {"name": "Nalgonda", "category": "district", "district": "Nalgonda", "state": "Telangana", "lat": 17.0577, "lon": 79.2684, "pincode": "508001"},
    {"name": "Khammam", "category": "district", "district": "Khammam", "state": "Telangana", "lat": 17.2473, "lon": 80.1514, "pincode": "507001"},

    # Maharashtra
    {"name": "Nashik", "category": "district", "district": "Nashik", "state": "Maharashtra", "lat": 19.9975, "lon": 73.7898, "pincode": "422001"},
    {"name": "Niphad", "category": "taluk", "district": "Nashik", "state": "Maharashtra", "lat": 20.0822, "lon": 74.1081, "pincode": "422303"},
    {"name": "Pune", "category": "district", "district": "Pune", "state": "Maharashtra", "lat": 18.5204, "lon": 73.8567, "pincode": "411001"},
    {"name": "Baramati", "category": "taluk", "district": "Pune", "state": "Maharashtra", "lat": 18.1516, "lon": 74.5770, "pincode": "413102"},
    {"name": "Ahmednagar", "category": "district", "district": "Ahmednagar", "state": "Maharashtra", "lat": 19.0948, "lon": 74.7480, "pincode": "414001"},
    {"name": "Rahuri", "category": "taluk", "district": "Ahmednagar", "state": "Maharashtra", "lat": 19.3900, "lon": 74.6500, "pincode": "413705"},
    {"name": "Solapur", "category": "district", "district": "Solapur", "state": "Maharashtra", "lat": 17.6599, "lon": 75.9064, "pincode": "413001"},
    {"name": "Kolhapur", "category": "district", "district": "Kolhapur", "state": "Maharashtra", "lat": 16.7050, "lon": 74.2433, "pincode": "416001"},
    {"name": "Sangli", "category": "district", "district": "Sangli", "state": "Maharashtra", "lat": 16.8524, "lon": 74.5815, "pincode": "416416"},
    {"name": "Satara", "category": "district", "district": "Satara", "state": "Maharashtra", "lat": 17.6805, "lon": 73.9935, "pincode": "415001"},
    {"name": "Nagpur", "category": "district", "district": "Nagpur", "state": "Maharashtra", "lat": 21.1458, "lon": 79.0882, "pincode": "440001"},
    {"name": "Amravati", "category": "district", "district": "Amravati", "state": "Maharashtra", "lat": 20.9320, "lon": 77.7523, "pincode": "444601"},
    {"name": "Yavatmal", "category": "district", "district": "Yavatmal", "state": "Maharashtra", "lat": 20.3888, "lon": 78.1204, "pincode": "445001"},
    {"name": "Jalgaon", "category": "district", "district": "Jalgaon", "state": "Maharashtra", "lat": 21.0077, "lon": 75.5626, "pincode": "425001"},
    {"name": "Chhatrapati Sambhajinagar", "category": "district", "district": "Chhatrapati Sambhajinagar", "state": "Maharashtra", "lat": 19.8762, "lon": 75.3433, "pincode": "431001"},
    {"name": "Latur", "category": "district", "district": "Latur", "state": "Maharashtra", "lat": 18.4088, "lon": 76.5604, "pincode": "413512"},

    # Punjab & Haryana
    {"name": "Ludhiana", "category": "district", "district": "Ludhiana", "state": "Punjab", "lat": 30.9010, "lon": 75.8573, "pincode": "141001"},
    {"name": "Jalandhar", "category": "district", "district": "Jalandhar", "state": "Punjab", "lat": 31.3260, "lon": 75.5762, "pincode": "144001"},
    {"name": "Amritsar", "category": "district", "district": "Amritsar", "state": "Punjab", "lat": 31.6340, "lon": 74.8723, "pincode": "143001"},
    {"name": "Bathinda", "category": "district", "district": "Bathinda", "state": "Punjab", "lat": 30.2110, "lon": 74.9455, "pincode": "151001"},
    {"name": "Patiala", "category": "district", "district": "Patiala", "state": "Punjab", "lat": 30.3398, "lon": 76.3869, "pincode": "147001"},
    {"name": "Sangrur", "category": "district", "district": "Sangrur", "state": "Punjab", "lat": 30.2458, "lon": 75.8421, "pincode": "148001"},
    {"name": "Firozpur", "category": "district", "district": "Firozpur", "state": "Punjab", "lat": 30.9237, "lon": 74.6117, "pincode": "152001"},
    {"name": "Karnal", "category": "district", "district": "Karnal", "state": "Haryana", "lat": 29.6857, "lon": 76.9905, "pincode": "132001"},
    {"name": "Hisar", "category": "district", "district": "Hisar", "state": "Haryana", "lat": 29.1492, "lon": 75.7217, "pincode": "125001"},
    {"name": "Kurukshetra", "category": "district", "district": "Kurukshetra", "state": "Haryana", "lat": 29.9695, "lon": 76.8783, "pincode": "136118"},
    {"name": "Sirsa", "category": "district", "district": "Sirsa", "state": "Haryana", "lat": 29.5349, "lon": 75.0298, "pincode": "125055"},
    {"name": "Rohtak", "category": "district", "district": "Rohtak", "state": "Haryana", "lat": 28.8955, "lon": 76.6066, "pincode": "124001"},
    {"name": "Ambala", "category": "district", "district": "Ambala", "state": "Haryana", "lat": 30.3782, "lon": 76.7767, "pincode": "134003"},

    # Uttar Pradesh & Bihar
    {"name": "Lucknow", "category": "city", "district": "Lucknow", "state": "Uttar Pradesh", "lat": 26.8467, "lon": 80.9462, "pincode": "226001"},
    {"name": "Varanasi", "category": "district", "district": "Varanasi", "state": "Uttar Pradesh", "lat": 25.3176, "lon": 82.9739, "pincode": "221001"},
    {"name": "Kanpur", "category": "district", "district": "Kanpur Nagar", "state": "Uttar Pradesh", "lat": 26.4499, "lon": 80.3319, "pincode": "208001"},
    {"name": "Prayagraj", "category": "district", "district": "Prayagraj", "state": "Uttar Pradesh", "lat": 25.4358, "lon": 81.8463, "pincode": "211001"},
    {"name": "Gorakhpur", "category": "district", "district": "Gorakhpur", "state": "Uttar Pradesh", "lat": 26.7606, "lon": 83.3732, "pincode": "273001"},
    {"name": "Meerut", "category": "district", "district": "Meerut", "state": "Uttar Pradesh", "lat": 28.9845, "lon": 77.7064, "pincode": "250001"},
    {"name": "Bareilly", "category": "district", "district": "Bareilly", "state": "Uttar Pradesh", "lat": 28.3670, "lon": 79.4304, "pincode": "243001"},
    {"name": "Agra", "category": "district", "district": "Agra", "state": "Uttar Pradesh", "lat": 27.1767, "lon": 78.0081, "pincode": "282001"},
    {"name": "Aligarh", "category": "district", "district": "Aligarh", "state": "Uttar Pradesh", "lat": 27.8974, "lon": 78.0880, "pincode": "202001"},
    {"name": "Muzaffarnagar", "category": "district", "district": "Muzaffarnagar", "state": "Uttar Pradesh", "lat": 29.4727, "lon": 77.7085, "pincode": "251001"},
    {"name": "Patna", "category": "city", "district": "Patna", "state": "Bihar", "lat": 25.5941, "lon": 85.1376, "pincode": "800001"},
    {"name": "Gaya", "category": "district", "district": "Gaya", "state": "Bihar", "lat": 24.7955, "lon": 85.0002, "pincode": "823001"},
    {"name": "Muzaffarpur", "category": "district", "district": "Muzaffarpur", "state": "Bihar", "lat": 26.1209, "lon": 85.3647, "pincode": "842001"},
    {"name": "Bhagalpur", "category": "district", "district": "Bhagalpur", "state": "Bihar", "lat": 25.2425, "lon": 86.9842, "pincode": "812001"},
    {"name": "Purnia", "category": "district", "district": "Purnia", "state": "Bihar", "lat": 25.7771, "lon": 87.4753, "pincode": "854301"},
    {"name": "Darbhanga", "category": "district", "district": "Darbhanga", "state": "Bihar", "lat": 26.1542, "lon": 85.8918, "pincode": "846004"},

    # Madhya Pradesh & Gujarat
    {"name": "Indore", "category": "district", "district": "Indore", "state": "Madhya Pradesh", "lat": 22.7196, "lon": 75.8577, "pincode": "452001"},
    {"name": "Bhopal", "category": "city", "district": "Bhopal", "state": "Madhya Pradesh", "lat": 23.2599, "lon": 77.4126, "pincode": "462001"},
    {"name": "Ujjain", "category": "district", "district": "Ujjain", "state": "Madhya Pradesh", "lat": 23.1765, "lon": 75.7885, "pincode": "456001"},
    {"name": "Jabalpur", "category": "district", "district": "Jabalpur", "state": "Madhya Pradesh", "lat": 23.1815, "lon": 79.9864, "pincode": "482001"},
    {"name": "Hoshangabad", "category": "district", "district": "Narmadapuram", "state": "Madhya Pradesh", "lat": 22.7519, "lon": 77.7289, "pincode": "461001"},
    {"name": "Sehore", "category": "district", "district": "Sehore", "state": "Madhya Pradesh", "lat": 23.2031, "lon": 77.0844, "pincode": "466001"},
    {"name": "Ahmedabad", "category": "city", "district": "Ahmedabad", "state": "Gujarat", "lat": 23.0225, "lon": 72.5714, "pincode": "380001"},
    {"name": "Surat", "category": "city", "district": "Surat", "state": "Gujarat", "lat": 21.1702, "lon": 72.8311, "pincode": "395001"},
    {"name": "Rajkot", "category": "district", "district": "Rajkot", "state": "Gujarat", "lat": 22.3039, "lon": 70.8022, "pincode": "360001"},
    {"name": "Junagadh", "category": "district", "district": "Junagadh", "state": "Gujarat", "lat": 21.5222, "lon": 70.4579, "pincode": "362001"},
    {"name": "Anand", "category": "district", "district": "Anand", "state": "Gujarat", "lat": 22.5645, "lon": 72.9289, "pincode": "388001"},
    {"name": "Mehsana", "category": "district", "district": "Mehsana", "state": "Gujarat", "lat": 23.5880, "lon": 72.3693, "pincode": "384001"},
    {"name": "Banaskantha", "category": "district", "district": "Banaskantha", "state": "Gujarat", "lat": 24.1724, "lon": 72.4346, "pincode": "385001"},

    # Rajasthan
    {"name": "Jaipur", "category": "city", "district": "Jaipur", "state": "Rajasthan", "lat": 26.9124, "lon": 75.7873, "pincode": "302001"},
    {"name": "Jodhpur", "category": "district", "district": "Jodhpur", "state": "Rajasthan", "lat": 26.2389, "lon": 73.0243, "pincode": "342001"},
    {"name": "Kota", "category": "district", "district": "Kota", "state": "Rajasthan", "lat": 25.2138, "lon": 75.8648, "pincode": "324001"},
    {"name": "Ganganagar", "category": "district", "district": "Sri Ganganagar", "state": "Rajasthan", "lat": 29.9038, "lon": 73.8772, "pincode": "335001"},
    {"name": "Hanumangarh", "category": "district", "district": "Hanumangarh", "state": "Rajasthan", "lat": 29.5819, "lon": 74.3294, "pincode": "335512"},
    {"name": "Alwar", "category": "district", "district": "Alwar", "state": "Rajasthan", "lat": 27.5530, "lon": 76.6346, "pincode": "301001"},
    {"name": "Udaipur", "category": "district", "district": "Udaipur", "state": "Rajasthan", "lat": 24.5854, "lon": 73.7125, "pincode": "313001"},

    # Kerala
    {"name": "Palakkad", "category": "district", "district": "Palakkad", "state": "Kerala", "lat": 10.7867, "lon": 76.6548, "pincode": "678001"},
    {"name": "Chittur", "category": "taluk", "district": "Palakkad", "state": "Kerala", "lat": 10.6974, "lon": 76.7196, "pincode": "678101"},
    {"name": "Wayanad", "category": "district", "district": "Wayanad", "state": "Kerala", "lat": 11.6854, "lon": 76.1320, "pincode": "673121"},
    {"name": "Kalpetta", "category": "taluk", "district": "Wayanad", "state": "Kerala", "lat": 11.6094, "lon": 76.0827, "pincode": "673121"},
    {"name": "Idukki", "category": "district", "district": "Idukki", "state": "Kerala", "lat": 9.8500, "lon": 76.9667, "pincode": "685602"},
    {"name": "Alappuzha", "category": "district", "district": "Alappuzha", "state": "Kerala", "lat": 9.4981, "lon": 76.3388, "pincode": "688001"},
    {"name": "Thrissur", "category": "district", "district": "Thrissur", "state": "Kerala", "lat": 10.5276, "lon": 76.2144, "pincode": "680001"},
    {"name": "Kochi", "category": "city", "district": "Ernakulam", "state": "Kerala", "lat": 9.9312, "lon": 76.2673, "pincode": "682001"},
    {"name": "Thiruvananthapuram", "category": "city", "district": "Thiruvananthapuram", "state": "Kerala", "lat": 8.5241, "lon": 76.9366, "pincode": "695001"},

    # Eastern & North Eastern States
    {"name": "Kolkata", "category": "city", "district": "Kolkata", "state": "West Bengal", "lat": 22.5726, "lon": 88.3639, "pincode": "700001"},
    {"name": "Bardhaman", "category": "district", "district": "Purba Bardhaman", "state": "West Bengal", "lat": 23.2324, "lon": 87.8615, "pincode": "713101"},
    {"name": "Hooghly", "category": "district", "district": "Hooghly", "state": "West Bengal", "lat": 22.9039, "lon": 88.3968, "pincode": "712101"},
    {"name": "Murshidabad", "category": "district", "district": "Murshidabad", "state": "West Bengal", "lat": 24.1800, "lon": 88.2700, "pincode": "742101"},
    {"name": "Bhubaneswar", "category": "city", "district": "Khurda", "state": "Odisha", "lat": 20.2961, "lon": 85.8245, "pincode": "751001"},
    {"name": "Cuttack", "category": "district", "district": "Cuttack", "state": "Odisha", "lat": 20.4625, "lon": 85.8828, "pincode": "753001"},
    {"name": "Sambalpur", "category": "district", "district": "Sambalpur", "state": "Odisha", "lat": 21.4669, "lon": 83.9812, "pincode": "768001"},
    {"name": "Ranchi", "category": "city", "district": "Ranchi", "state": "Jharkhand", "lat": 23.3441, "lon": 85.3096, "pincode": "834001"},
    {"name": "Raipur", "category": "city", "district": "Raipur", "state": "Chhattisgarh", "lat": 21.2514, "lon": 81.6296, "pincode": "492001"},
    {"name": "Bilaspur", "category": "district", "district": "Bilaspur", "state": "Chhattisgarh", "lat": 22.0797, "lon": 82.1409, "pincode": "495001"},
    {"name": "Guwahati", "category": "city", "district": "Kamrup Metropolitan", "state": "Assam", "lat": 26.1445, "lon": 91.7362, "pincode": "781001"},
    {"name": "Jorhat", "category": "district", "district": "Jorhat", "state": "Assam", "lat": 26.7509, "lon": 94.2037, "pincode": "785001"},
    {"name": "Shimla", "category": "city", "district": "Shimla", "state": "Himachal Pradesh", "lat": 31.1048, "lon": 77.1734, "pincode": "171001"},
    {"name": "Kullu", "category": "district", "district": "Kullu", "state": "Himachal Pradesh", "lat": 31.9579, "lon": 77.1095, "pincode": "175101"},
    {"name": "Dehradun", "category": "city", "district": "Dehradun", "state": "Uttarakhand", "lat": 30.3165, "lon": 78.0322, "pincode": "248001"},
    {"name": "Haridwar", "category": "district", "district": "Haridwar", "state": "Uttarakhand", "lat": 29.9457, "lon": 78.1642, "pincode": "249401"},
    {"name": "Srinagar", "category": "city", "district": "Srinagar", "state": "Jammu and Kashmir", "lat": 34.0837, "lon": 74.7973, "pincode": "190001"},
    {"name": "Jammu", "category": "city", "district": "Jammu", "state": "Jammu and Kashmir", "lat": 32.7266, "lon": 74.8570, "pincode": "180001"},
]


class IndiaLocationService:
    """Nationwide location lookup, autocompletion, PIN code resolution, and GPS coordinate parsing."""

    @staticmethod
    def search_locations(query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Search nationwide locations by State, District, Taluk, Village, City, PIN code, or Lat/Lng.
        """
        cleaned = query.strip()
        if not cleaned:
            return []

        results: List[Dict[str, Any]] = []

        # 1. Check if user typed coordinates: "11.0168, 76.9558" or "11.0168 76.9558" or "11.0168N, 76.9558E"
        coord_match = re.match(r"^[-+]?([1-8]?\d(\.\d+)?|90(\.0+)?)[,\s]+[-+]?(180(\.0+)?|((1[0-7]\d)|([1-9]?\d))(\.\d+)?)$", cleaned)
        if coord_match:
            parts = re.split(r"[,\s]+", cleaned)
            try:
                lat = float(parts[0])
                lon = float(parts[1])
                # Ensure it's valid coordinate
                if -90 <= lat <= 90 and -180 <= lon <= 180:
                    results.append({
                        "place_id": f"coord_{lat}_{lon}",
                        "display_name": f"GPS Coordinates: {lat:.5f}°, {lon:.5f}°",
                        "name": f"{lat:.5f}°, {lon:.5f}°",
                        "category": "coordinates",
                        "state": "Custom GPS Location",
                        "district": None,
                        "lat": lat,
                        "lon": lon,
                        "boundingbox": [lat - 0.01, lat + 0.01, lon - 0.01, lon + 0.01],
                    })
                    return results
            except (ValueError, IndexError):
                pass

        # 2. Check 6-digit Indian PIN Code: e.g. "641001", "PIN 641001"
        pin_match = re.search(r"\b([1-9][0-9]{5})\b", cleaned)
        if pin_match:
            pin = pin_match.group(1)
            matching_pin = [loc for loc in INDIA_LOCALITIES if loc.get("pincode") == pin]
            if matching_pin:
                for loc in matching_pin:
                    results.append({
                        "place_id": f"pin_{pin}_{loc['name'].lower()}",
                        "display_name": f"PIN {pin} — {loc['name']}, {loc.get('district', '')}, {loc['state']}",
                        "name": f"{loc['name']} (PIN {pin})",
                        "category": "pincode",
                        "state": loc["state"],
                        "district": loc.get("district"),
                        "lat": loc["lat"],
                        "lon": loc["lon"],
                        "boundingbox": [loc["lat"] - 0.03, loc["lat"] + 0.03, loc["lon"] - 0.03, loc["lon"] + 0.03],
                    })

        # 3. Match States & Union Territories
        q_lower = cleaned.lower()
        for state in INDIA_STATES:
            if q_lower in state["name"].lower():
                results.append({
                    "place_id": f"state_{state['name'].lower().replace(' ', '_')}",
                    "display_name": f"{state['name']}, India ({state['category'].replace('_', ' ').title()})",
                    "name": state["name"],
                    "category": state["category"],
                    "state": state["name"],
                    "district": None,
                    "lat": state["lat"],
                    "lon": state["lon"],
                    "boundingbox": state["bbox"],
                })

        # 4. Match Localities (Districts, Taluks, Villages, Cities)
        for loc in INDIA_LOCALITIES:
            loc_name = loc["name"].lower()
            dist_name = loc.get("district", "").lower()
            state_name = loc.get("state", "").lower()

            # Direct name match or composite match ("pollachi coimbatore", "pollachi tamil nadu")
            if (q_lower in loc_name or
                (loc_name in q_lower and dist_name in q_lower) or
                (loc_name in q_lower and state_name in q_lower)):
                
                category_label = loc["category"].capitalize()
                dist_info = f", {loc['district']}" if loc.get("district") and loc["district"] != loc["name"] else ""
                disp = f"{loc['name']}{dist_info}, {loc['state']} ({category_label})"

                results.append({
                    "place_id": f"loc_{loc['name'].lower().replace(' ', '_')}_{loc['lat']}",
                    "display_name": disp,
                    "name": loc["name"],
                    "category": loc["category"],
                    "state": loc["state"],
                    "district": loc.get("district"),
                    "lat": loc["lat"],
                    "lon": loc["lon"],
                    "boundingbox": [loc["lat"] - 0.05, loc["lat"] + 0.05, loc["lon"] - 0.05, loc["lon"] + 0.05],
                })

        # Deduplicate results by place_id while preserving order
        seen_ids = set()
        deduped: List[Dict[str, Any]] = []
        for r in results:
            if r["place_id"] not in seen_ids:
                seen_ids.add(r["place_id"])
                deduped.append(r)

        return deduped[:limit]
