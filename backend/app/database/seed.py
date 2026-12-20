from __future__ import annotations

import json
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.entities import Scheme, Scholarship
from app.services.verification import enforce_verification_status

VERIFIED_DATE = "2025-02-01"

SCHEMES_DATA: List[Dict[str, Any]] = [
    {
        "slug": "subhadra-yojana-odisha",
        "name": "Subhadra Yojana (Odisha)",
        "description": (
            "Financial empowerment assistance scheme by the Government of Odisha for eligible "
            "women aged 21 to 60 years, transferred directly to Aadhaar-enabled bank accounts."
        ),
        "department": "Department of Women & Child Development, Government of Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Women Empowerment",
        "age_min": 21,
        "age_max": 60,
        "occupations_json": json.dumps(["any", "homemaker", "self_employed", "farmer", "worker"]),
        "income_limit": 250000,
        "student_only": False,
        "gender_eligibility": "female",
        "benefits_json": json.dumps([
            "Direct bank transfer financial assistance of Rs. 10,000 per year (in two equal installments of Rs. 5,000) as per scheme guidelines",
            "Support toward household financial independence and livelihood needs",
        ]),
        "eligibility_json": json.dumps([
            "Permanent resident of Odisha",
            "Woman aged 21 years or above and below 60 years as per official cut-off date",
            "Covered under National Food Security Act (NFSA) or State Food Security Scheme (SFSS), or family income below official threshold (verify exact exclusions on portal)",
            "Not an income-tax payee or ineligible government employee as specified in guidelines",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card linked with active mobile number",
            "Single-holder Aadhaar-seeded bank account passbook",
            "Ration card (NFSA/SFSS) or income details if applicable",
        ]),
        "procedure_json": json.dumps([
            "Obtain or download the Subhadra application form from a nearby Anganwadi Centre, Mo Seba Kendra, or official portal",
            "Complete e-KYC verification and submit details at the nearest Mo Seba Kendra / CSC",
            "Track application status and DBT seeding on the official Subhadra portal",
        ]),
        "official_url": "https://subhadra.odisha.gov.in/",
        "source_name": "Government of Odisha — Subhadra Portal / WCD Department",
        "source_url": "https://wcd.odisha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "cm-kisan-odisha",
        "name": "CM-KISAN (Odisha)",
        "description": (
            "Agricultural financial support scheme of the Government of Odisha providing "
            "seasonal assistance to small and marginal farmers as well as landless agricultural households."
        ),
        "department": "Department of Agriculture & Farmers' Empowerment, Government of Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Agriculture & Livelihood",
        "age_min": 18,
        "age_max": 120,
        "occupations_json": json.dumps(["farmer", "agricultural_worker"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Seasonal financial support for cultivation inputs and household agricultural needs",
            "Separate livelihood support track for eligible landless agricultural households",
        ]),
        "eligibility_json": json.dumps([
            "Permanent resident of Odisha engaged in agriculture",
            "Small or marginal farmer, or landless agricultural household as defined under Odisha guidelines",
            "Not excluded under government employee or income-tax criteria (verify exact rules on portal)",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card",
            "Land ownership records (RoR / Patta) for cultivators",
            "Bank passbook linked to Aadhaar for Direct Benefit Transfer",
        ]),
        "procedure_json": json.dumps([
            "Check existing beneficiary status on the CM-KISAN Odisha portal",
            "For new registration or grievance updates, apply online via the official portal or visit your local Krishi / Panchayat office",
            "Complete e-KYC to keep benefit transfers active",
        ]),
        "official_url": "https://cmkisan.odisha.gov.in/",
        "source_name": "Department of Agriculture & Farmers' Empowerment, Odisha",
        "source_url": "https://agri.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "gopabandhu-jan-arogya-odisha",
        "name": "Gopabandhu Jan Arogya Yojana / State Health Assurance (Odisha)",
        "description": (
            "Cashless healthcare assurance programme in Odisha supporting eligible families "
            "for secondary and tertiary inpatient hospital treatment across empanelled hospitals."
        ),
        "department": "Department of Health & Family Welfare, Government of Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Healthcare",
        "age_min": 0,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "farmer", "worker", "homemaker", "self_employed", "student"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Cashless inpatient treatment at empanelled public and private hospitals",
            "Expanded annual family health assurance coverage (verify current integration limits on official portal)",
        ]),
        "eligibility_json": json.dumps([
            "Resident families in Odisha holding eligible NFSA / SFSS food security cards or covered under converged health assurance lists",
        ]),
        "documents_json": json.dumps([
            "NFSA / SFSS Ration Card or state health assurance card",
            "Aadhaar card for member identity verification at hospital desk",
        ]),
        "procedure_json": json.dumps([
            "Verify family eligibility at the nearest Swasthya Mitra helpdesk or official Odisha Health portal",
            "Present your ration/health card and Aadhaar at an empanelled hospital's helpdesk during admission",
        ]),
        "official_url": "https://health.odisha.gov.in/",
        "source_name": "Department of Health & Family Welfare, Government of Odisha",
        "source_url": "https://health.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "madhu-babu-pension-yojana-odisha",
        "name": "Madhu Babu Pension Yojana (Odisha)",
        "description": (
            "Monthly social security pension scheme by the Government of Odisha for elderly citizens, "
            "widows, persons with disabilities, and other eligible vulnerable groups."
        ),
        "department": "Department of Social Security & Empowerment of Persons with Disabilities, Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Social Security & Pension",
        "age_min": 0,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "senior", "unemployed", "worker", "homemaker"]),
        "income_limit": 24000,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Regular monthly pension assistance paid directly to beneficiary account or panchayat disbursement",
            "Higher pension slab for senior citizens aged 80+ and persons with severe disabilities (verify current rates on SSEPD portal)",
        ]),
        "eligibility_json": json.dumps([
            "Permanent resident of Odisha",
            "Senior citizens (60+ years), widows (any age), or persons with benchmark disability (>=40%)",
            "Not receiving another government pension and within official family income limit",
        ]),
        "documents_json": json.dumps([
            "Age proof / Aadhaar card",
            "Income certificate from competent authority",
            "Disability certificate (UDID) or spouse death certificate where applicable",
            "Bank passbook",
        ]),
        "procedure_json": json.dumps([
            "Apply online through the SSEPD portal or submit physical form at Block / ULB office",
            "Verification is conducted by Block Social Security Officer / Gram Panchayat",
            "Track sanction status on ssepd.odisha.gov.in",
        ]),
        "official_url": "https://ssepd.odisha.gov.in/",
        "source_name": "SSEPD Department, Government of Odisha",
        "source_url": "https://ssepd.odisha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "mamata-scheme-odisha",
        "name": "MAMATA Maternity Benefit Scheme (Odisha)",
        "description": (
            "Conditional cash transfer maternity assistance scheme in Odisha supporting "
            "pregnant and lactating women to improve maternal and infant nutrition."
        ),
        "department": "Department of Women & Child Development, Government of Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Maternal & Child Health",
        "age_min": 19,
        "age_max": 50,
        "occupations_json": json.dumps(["any", "homemaker", "worker", "farmer"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "female",
        "benefits_json": json.dumps([
            "Direct financial support across milestones linked to antenatal care and child immunization",
            "Encourages safe institutional delivery and early infant nutrition",
        ]),
        "eligibility_json": json.dumps([
            "Pregnant and lactating women aged 19 years and above residing in Odisha",
            "Applies up to first two live births (verify current integrated PMMVY-MAMATA rules at Anganwadi)",
            "Not employed in regular central/state government or PSU service",
        ]),
        "documents_json": json.dumps([
            "MCP (Mother and Child Protection) card",
            "Aadhaar card of beneficiary",
            "Bank account passbook",
        ]),
        "procedure_json": json.dumps([
            "Register pregnancy at your nearest Anganwadi Centre (AWC)",
            "Complete required antenatal checkups and immunization milestones recorded in MCP card",
            "Anganwadi Worker submits claim for DBT installment release",
        ]),
        "official_url": "https://wcd.odisha.gov.in/",
        "source_name": "Women & Child Development Department, Odisha",
        "source_url": "https://wcd.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "antyodaya-gruha-yojana-odisha",
        "name": "Rural Housing Assistance / Antyodaya Gruha Yojana (Odisha)",
        "description": (
            "State rural housing support initiative for vulnerable families in Odisha lacking "
            "a permanent pucca house and not covered under central housing allocations."
        ),
        "department": "Panchayati Raj & Drinking Water Department, Government of Odisha",
        "level": "state",
        "state": "Odisha",
        "category": "Housing",
        "age_min": 18,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "worker", "farmer", "homemaker"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Financial grant in installments for construction of a safe pucca house with sanitation convergence",
        ]),
        "eligibility_json": json.dumps([
            "Rural household in Odisha living in kutcha / dilapidated house or homeless",
            "Priority given to vulnerable, disaster-affected, or disabled-headed households per state norms",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card & residence proof",
            "Land record / homestead patta",
            "Bank account details & Gram Sabha verification",
        ]),
        "procedure_json": json.dumps([
            "Check eligibility list and notification at your Gram Panchayat or Block office",
            "Submit household verification documents during official survey windows",
            "Monitor geo-tagged construction milestones via Odisha Rural Housing portal",
        ]),
        "official_url": "https://rhodisha.gov.in/",
        "source_name": "Rural Housing Portal, Government of Odisha",
        "source_url": "https://panchayat.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "ayushman-bharat-pmjay",
        "name": "Ayushman Bharat — Pradhan Mantri Jan Arogya Yojana (PM-JAY)",
        "description": (
            "National public health assurance scheme offering cashless inpatient coverage up to "
            "Rs. 5 lakh per family per year for secondary and tertiary care across India."
        ),
        "department": "National Health Authority, Ministry of Health & Family Welfare",
        "level": "central",
        "state": "All India",
        "category": "Healthcare",
        "age_min": 0,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "worker", "farmer", "homemaker", "self_employed", "senior", "student"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Cashless coverage up to Rs. 5,00,000 per eligible family per year",
            "Covers pre-hospitalization diagnostics, surgery, medicines, and post-hospitalization care",
            "Portable across empanelled public and private hospitals nationwide",
        ]),
        "eligibility_json": json.dumps([
            "Eligible families listed under SECC 2011 deprivation criteria, RSBY, or converged state lists",
            "Senior citizens aged 70+ covered under the Ayushman Vaya Vandana extension (verify enrollment on beneficiary portal)",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card",
            "Ration card or family ID for beneficiary verification",
        ]),
        "procedure_json": json.dumps([
            "Visit beneficiary.nha.gov.in to check if your family is listed",
            "Complete e-KYC online or at a nearby Common Service Centre (CSC) / empanelled hospital desk",
            "Download your Ayushman Card for cashless admission",
        ]),
        "official_url": "https://pmjay.gov.in/",
        "source_name": "National Health Authority (pmjay.gov.in)",
        "source_url": "https://beneficiary.nha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "pm-kisan-samman-nidhi",
        "name": "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
        "description": (
            "Central sector income support scheme providing Rs. 6,000 per year in three equal "
            "installments directly to landholding farmer families across India."
        ),
        "department": "Ministry of Agriculture & Farmers Welfare, Government of India",
        "level": "central",
        "state": "All India",
        "category": "Agriculture & Livelihood",
        "age_min": 18,
        "age_max": 120,
        "occupations_json": json.dumps(["farmer"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Rs. 6,000 per year transferred in three installments of Rs. 2,000 directly into bank account",
        ]),
        "eligibility_json": json.dumps([
            "Cultivable landholding farmer families (husband, wife, and minor children)",
            "Excluded categories include institutional landholders, income-tax payers, and constitutional/pension exclusions",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card (with e-KYC completed)",
            "Landholding ownership records (RoR)",
            "Aadhaar-seeded bank account passbook",
        ]),
        "procedure_json": json.dumps([
            "Visit pmkisan.gov.in and select 'New Farmer Registration' or visit your nearest CSC",
            "Complete OTP or biometric e-KYC",
            "State nodal officer verifies land records before installment release",
        ]),
        "official_url": "https://pmkisan.gov.in/",
        "source_name": "Ministry of Agriculture & Farmers Welfare (pmkisan.gov.in)",
        "source_url": "https://pmkisan.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "pm-awas-yojana",
        "name": "Pradhan Mantri Awas Yojana (Gramin & Urban)",
        "description": (
            "National housing mission supporting eligible rural and urban families without a pucca "
            "house through construction grants or subsidized housing assistance."
        ),
        "department": "Ministry of Rural Development / Ministry of Housing & Urban Affairs",
        "level": "central",
        "state": "All India",
        "category": "Housing",
        "age_min": 18,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "worker", "farmer", "self_employed", "homemaker"]),
        "income_limit": 300000,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Financial assistance in stages for building or upgrading to an all-weather pucca house",
            "Convergence with toilet construction and clean cooking/electricity schemes where applicable",
        ]),
        "eligibility_json": json.dumps([
            "Homeless families or households living in zero/one/two-room kutcha walls and kutcha roof structures",
            "Beneficiary family must not already own a pucca house anywhere in India",
        ]),
        "documents_json": json.dumps([
            "Aadhaar card with consent",
            "Bank account details",
            "Income / residence verification and land record where applicable",
        ]),
        "procedure_json": json.dumps([
            "For rural areas, verify inclusion via Gram Panchayat / pmayg.nic.in",
            "For urban areas, check eligibility and apply through Urban Local Body or pmaymis.gov.in",
        ]),
        "official_url": "https://pmayg.nic.in/",
        "source_name": "Ministry of Rural Development / MoHUA",
        "source_url": "https://pmaymis.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "pm-ujjwala-yojana",
        "name": "Pradhan Mantri Ujjwala Yojana (PMUY 2.0)",
        "description": (
            "Clean cooking fuel scheme providing deposit-free LPG connections and first refill "
            "assistance to adult women from eligible low-income households."
        ),
        "department": "Ministry of Petroleum & Natural Gas, Government of India",
        "level": "central",
        "state": "All India",
        "category": "Energy & Household Welfare",
        "age_min": 18,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "homemaker", "worker", "farmer"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "female",
        "benefits_json": json.dumps([
            "Deposit-free LPG connection",
            "First refill and stove assistance as per current PMUY 2.0 norms",
        ]),
        "eligibility_json": json.dumps([
            "Adult woman (18+ years) from a household without an existing LPG connection",
            "Belonging to eligible categories (SECC, Antyodaya, PMAY-G, SC/ST, forest dwellers, or poor households under 14-point declaration)",
        ]),
        "documents_json": json.dumps([
            "Know Your Customer (e-KYC) & Aadhaar card",
            "Ration card or family composition proof",
            "Bank account number & IFSC",
        ]),
        "procedure_json": json.dumps([
            "Apply online at pmuy.gov.in or visit your nearest LPG distributor (Indane, Bharatgas, HP Gas)",
            "Choose distributor and submit KYC documents",
            "Connection is issued after address & deduplication check",
        ]),
        "official_url": "https://www.pmuy.gov.in/",
        "source_name": "Ministry of Petroleum & Natural Gas (pmuy.gov.in)",
        "source_url": "https://www.pmuy.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "nfsa-one-nation-one-ration",
        "name": "National Food Security Act (NFSA) — Ration Card & ONORC",
        "description": (
            "Subsidized food grain entitlement for Priority Households and Antyodaya families, "
            "portable across fair price shops nationwide via One Nation One Ration Card."
        ),
        "department": "Department of Food & Public Distribution, Government of India",
        "level": "central",
        "state": "All India",
        "category": "Food Security",
        "age_min": 0,
        "age_max": 120,
        "occupations_json": json.dumps(["any", "worker", "farmer", "homemaker", "unemployed"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Monthly subsidized food grains per eligible household member at Fair Price Shops",
            "Inter-state portability for migrant workers through biometric authentication",
        ]),
        "eligibility_json": json.dumps([
            "Families identified under State Priority Household (PHH) or Antyodaya Anna Yojana (AAY) criteria",
        ]),
        "documents_json": json.dumps([
            "Aadhaar cards of family members",
            "Residence & income proof as required by State Food Supplies department",
        ]),
        "procedure_json": json.dumps([
            "Apply or update family members through your State Food Portal or nearest Mo Seba Kendra / CSC",
            "Link Aadhaar of every family member to activate ONORC portability",
        ]),
        "official_url": "https://nfsa.gov.in/",
        "source_name": "Department of Food & Public Distribution (nfsa.gov.in)",
        "source_url": "https://nfsa.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "pm-mudra-yojana",
        "name": "Pradhan Mantri MUDRA Yojana (PMMY)",
        "description": (
            "Collateral-free micro-enterprise credit support for small non-farm businesses, "
            "artisans, shopkeepers, and service entrepreneurs across India."
        ),
        "department": "Department of Financial Services, Ministry of Finance",
        "level": "central",
        "state": "All India",
        "category": "Self-Employment & Credit",
        "age_min": 18,
        "age_max": 65,
        "occupations_json": json.dumps(["self_employed", "worker", "homemaker"]),
        "income_limit": None,
        "student_only": False,
        "gender_eligibility": "all",
        "benefits_json": json.dumps([
            "Collateral-free business loans across Shishu, Kishore, and Tarun categories (verify current maximum limits on mudra.org.in)",
        ]),
        "eligibility_json": json.dumps([
            "Indian citizen with a viable non-farm income-generating business plan in manufacturing, trading, or services",
            "Not a defaulter with any bank or financial institution",
        ]),
        "documents_json": json.dumps([
            "Identity & address proof (Aadhaar / Voter ID)",
            "Business registration or activity proof & quotation for equipment if applicable",
            "Bank statement / photographs",
        ]),
        "procedure_json": json.dumps([
            "Prepare a concise business plan and visit a participating bank, NBFC, or apply via JanSamarth portal",
            "Submit KYC and business documents for credit appraisal",
        ]),
        "official_url": "https://www.jansamarth.in/",
        "source_name": "MUDRA / Department of Financial Services",
        "source_url": "https://www.mudra.org.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
]

SCHOLARSHIPS_DATA: List[Dict[str, Any]] = [
    {
        "slug": "odisha-e-medhabruti-scholarship",
        "name": "e-Medhabruti Higher Education & Technical (B.Tech / UG / PG) Scholarship — Odisha",
        "education_level": "undergraduate",
        "state": "Odisha",
        "category": "All Categories",
        "family_income_max": 800000,
        "scholarship_type": "Merit-cum-Means / B.Tech & Technical",
        "application_status": "Check Odisha Portal for Current Cycle",
        "eligibility": (
            "Domicile students of Odisha admitted into recognized Undergraduate, Postgraduate, "
            "or Technical/Professional programmes (including B.Tech / B.E. / MCA / MBA) meeting minimum "
            "qualifying marks (verify current stream percentage on portal) with family income <= Rs. 8,00,000 per annum."
        ),
        "benefits": "Annual merit scholarship across UG, PG, and Technical/Professional (B.Tech) tracks (verify exact slab on official portal).",
        "documents_json": json.dumps([
            "Odisha domicile / resident certificate",
            "Annual family income certificate",
            "Last qualifying examination marksheet (10+2 / UG)",
            "B.Tech / College ID & admission receipt",
            "Aadhaar-linked bank passbook",
        ]),
        "application_process_json": json.dumps([
            "Visit scholarship.odisha.gov.in and select Higher Education Department -> e-Medhabruti (UG / PG / Technical & Professional)",
            "Complete online registration with Aadhaar and academic details",
            "Ensure your institute principal/nodal officer validates enrollment before portal cut-off",
        ]),
        "deadline": "Not fixed in offline cache — check scholarship.odisha.gov.in for current academic cycle dates",
        "official_url": "https://scholarship.odisha.gov.in/",
        "source_info": "Higher Education Department, Government of Odisha",
        "source_url": "https://dhe.odisha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "odisha-post-matric-scholarship",
        "name": "Post-Matric Scholarship (SC / ST / OBC / SEBC / EBC — Covers UG & B.Tech) — Odisha",
        "education_level": "undergraduate",
        "state": "Odisha",
        "category": "SC/ST/OBC/SEBC/EBC",
        "family_income_max": 250000,
        "scholarship_type": "Merit-cum-Means / B.Tech & Technical",
        "application_status": "Check Odisha Portal for Current Cycle",
        "eligibility": (
            "Permanent resident of Odisha belonging to SC, ST, OBC, SEBC, or EBC categories, "
            "enrolled in recognized post-matriculation courses (Class 11 to UG, B.Tech/Engineering, PG) "
            "within prescribed annual family income limits (verify exact category ceiling on portal)."
        ),
        "benefits": "Tuition/course fee reimbursement and monthly maintenance allowance transferred via DBT.",
        "documents_json": json.dumps([
            "Aadhaar card",
            "Caste certificate issued by competent authority",
            "Annual family income certificate",
            "Previous qualifying exam marksheet & college/B.Tech bonafide",
            "Active Aadhaar-seeded bank passbook",
        ]),
        "application_process_json": json.dumps([
            "Register on the Odisha State Scholarship Portal (scholarship.odisha.gov.in)",
            "Fill academic, bank, and category details and upload verified certificates",
            "Submit online and track institutional & district verification",
        ]),
        "deadline": "Not fixed in offline cache — check scholarship.odisha.gov.in for current academic year deadline",
        "official_url": "https://scholarship.odisha.gov.in/",
        "source_info": "ST & SC Development / State Scholarship Portal, Odisha",
        "source_url": "https://odisha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "odisha-kalia-scholarship",
        "name": "KALIA / CM-KISAN Scholarship (For Farmers' Children in B.Tech & Professional Courses) — Odisha",
        "education_level": "undergraduate",
        "state": "Odisha",
        "category": "Farmers' Children / Professional",
        "family_income_max": None,
        "scholarship_type": "Professional / B.Tech & Technical",
        "application_status": "Requires Verification on Odisha Portal",
        "eligibility": (
            "Children of eligible KALIA / CM-KISAN farmer beneficiaries in Odisha admitted on merit "
            "into recognized government technical/professional courses including B.Tech, Medical, "
            "Agriculture, and Polytechnic programmes."
        ),
        "benefits": "Course fee and hostel/mess support as per active state scheme guidelines (verify current convergence under CM-KISAN).",
        "documents_json": json.dumps([
            "Parent's KALIA / CM-KISAN beneficiary ID",
            "Aadhaar card & Odisha residence proof",
            "Admission letter & fee structure from government technical/professional institution",
            "Bank passbook",
        ]),
        "application_process_json": json.dumps([
            "Check active cycle availability on scholarship.odisha.gov.in",
            "Apply with parent's beneficiary ID and institution verification",
        ]),
        "deadline": "Requires verification — check scholarship.odisha.gov.in for active cycle",
        "official_url": "https://scholarship.odisha.gov.in/",
        "source_info": "Department of Agriculture & Farmers' Empowerment, Odisha",
        "source_url": "https://agri.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "odisha-pre-matric-scholarship",
        "name": "Pre-Matric Scholarship for School Students — Odisha",
        "education_level": "school",
        "state": "Odisha",
        "category": "SC/ST/OBC",
        "family_income_max": 250000,
        "scholarship_type": "School Retention Support",
        "application_status": "Check Odisha Portal for Current Cycle",
        "eligibility": (
            "Students studying in Classes 1 to 10 (hostellers and day scholars as applicable) "
            "in recognized schools in Odisha belonging to eligible categories and income brackets."
        ),
        "benefits": "Annual ad-hoc book/uniform grant and monthly stipend as per day-scholar/hosteller norms.",
        "documents_json": json.dumps([
            "School enrollment & attendance record",
            "Caste & income certificate (as required)",
            "Aadhaar & bank account details (student or joint parent account)",
        ]),
        "application_process_json": json.dumps([
            "Applications are typically initiated/verified via school headmasters on scholarship.odisha.gov.in",
            "Confirm bank Aadhaar seeding with your school office",
        ]),
        "deadline": "Not fixed in offline cache — check scholarship.odisha.gov.in for current cycle window",
        "official_url": "https://scholarship.odisha.gov.in/",
        "source_info": "Government of Odisha — State Scholarship Portal",
        "source_url": "https://odisha.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "gopabandhu-sikhya-sahayata-odisha",
        "name": "Gopabandhu Sikhya Sahayata Yojana — Odisha",
        "education_level": "undergraduate",
        "state": "Odisha",
        "category": "Vulnerable / Economically Weaker",
        "family_income_max": 250000,
        "scholarship_type": "Special Assistance",
        "application_status": "Requires Portal Verification",
        "eligibility": (
            "Students in Odisha from especially vulnerable families (such as HIV-affected households, "
            "single-parent/destitute families, or households without shelter) pursuing higher education."
        ),
        "benefits": "Annual educational assistance grant for tuition and study expenses.",
        "documents_json": json.dumps([
            "Domicile & family income proof",
            "Supporting vulnerability / district welfare certificate",
            "Admission proof & bank account",
        ]),
        "application_process_json": json.dumps([
            "Verify current active status on scholarship.odisha.gov.in",
            "Apply under Higher Education Department schemes with institutional verification",
        ]),
        "deadline": "Requires verification — check scholarship.odisha.gov.in",
        "official_url": "https://scholarship.odisha.gov.in/",
        "source_info": "Higher Education Department, Government of Odisha",
        "source_url": "https://dhe.odisha.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "aicte-pragati-girls-scholarship",
        "name": "AICTE Pragati Scholarship for Girl Students (B.Tech / Engineering & Diploma)",
        "education_level": "undergraduate",
        "state": "All India",
        "category": "Women / Technical Education",
        "family_income_max": 800000,
        "scholarship_type": "Women in STEM / B.Tech & Technical",
        "application_status": "Annual Cycle on NSP",
        "eligibility": (
            "Up to two girl children per family admitted to First Year (or lateral entry Second Year) "
            "of AICTE-approved B.Tech / Engineering Degree or Diploma programmes, with annual family "
            "income not exceeding Rs. 8,00,000."
        ),
        "benefits": "Rs. 50,000 per annum for every year of study (up to 4 years for B.Tech degree / 3 years for diploma).",
        "documents_json": json.dumps([
            "10th / 12th marksheets & admission letter in AICTE-approved B.Tech / Diploma institute",
            "Family income certificate",
            "Aadhaar & bank account details",
            "Self-declaration for up to two girl children per family",
        ]),
        "application_process_json": json.dumps([
            "Register on scholarships.gov.in with One Time Registration (OTR)",
            "Select AICTE — Pragati Scholarship Scheme and upload documents",
            "Institute verifies admission before AICTE merit processing",
        ]),
        "deadline": "Not fixed in offline cache — check scholarships.gov.in for current AICTE cycle dates",
        "official_url": "https://scholarships.gov.in/",
        "source_info": "AICTE / National Scholarship Portal",
        "source_url": "https://www.aicte-india.org/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "aicte-saksham-scholarship",
        "name": "AICTE Saksham Scholarship for Specially-Abled Students (B.Tech / Diploma)",
        "education_level": "undergraduate",
        "state": "All India",
        "category": "Persons with Benchmark Disability",
        "family_income_max": 800000,
        "scholarship_type": "B.Tech & Technical / Disability Support",
        "application_status": "Requires Portal Verification",
        "eligibility": (
            "Differently-abled students having disability of not less than 40% admitted to First Year "
            "of AICTE-approved B.Tech / Degree or Diploma technical courses, with family income up to Rs. 8,00,000."
        ),
        "benefits": "Rs. 50,000 per annum toward tuition, books, and technical learning equipment.",
        "documents_json": json.dumps([
            "UDID / Disability certificate (>=40%)",
            "Admission confirmation in AICTE-approved B.Tech / Diploma college",
            "Annual family income certificate & Aadhaar-linked bank account",
        ]),
        "application_process_json": json.dumps([
            "Generate OTR on scholarships.gov.in",
            "Apply under AICTE Saksham Scholarship and complete institute verification",
        ]),
        "deadline": "Requires verification — check scholarships.gov.in",
        "official_url": "https://scholarships.gov.in/",
        "source_info": "AICTE / National Scholarship Portal",
        "source_url": "https://www.aicte-india.org/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "nsp-central-sector-scholarship",
        "name": "Central Sector Scheme of Scholarships for College & University Students (PM-USP — UG / B.Tech / PG)",
        "education_level": "undergraduate",
        "state": "All India",
        "category": "All Categories",
        "family_income_max": 450000,
        "scholarship_type": "Merit-cum-Means / UG & B.Tech",
        "application_status": "Annual Cycle on NSP",
        "eligibility": (
            "Students above the 80th percentile in Class 12 board examinations pursuing regular "
            "degree courses (including BA/BSc/BCom/B.Tech, not distance mode) with annual family income up to Rs. 4,50,000."
        ),
        "benefits": "Rs. 12,000 per annum at graduation level (first 3 years) and Rs. 20,000 per annum at PG / 4th-5th year professional level (subject to renewal norms).",
        "documents_json": json.dumps([
            "Class 12 marksheet",
            "Parental income certificate",
            "Aadhaar card & OTR (One Time Registration) on NSP",
            "College enrollment verification",
        ]),
        "application_process_json": json.dumps([
            "Generate your One Time Registration (OTR) on scholarships.gov.in",
            "Complete face authentication / e-KYC and submit Central Sector Scholarship form",
            "Ensure institute nodal officer verifies your application before cutoff",
        ]),
        "deadline": "Not fixed in offline cache — check scholarships.gov.in for official opening and closing dates",
        "official_url": "https://scholarships.gov.in/",
        "source_info": "Department of Higher Education, Ministry of Education",
        "source_url": "https://www.education.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "nsp-nmmss-school",
        "name": "National Means-cum-Merit Scholarship Scheme (NMMSS)",
        "education_level": "school",
        "state": "All India",
        "category": "All Categories",
        "family_income_max": 350000,
        "scholarship_type": "Merit-cum-Means / School",
        "application_status": "Annual Cycle on NSP",
        "eligibility": (
            "Students studying in government, government-aided, or local body schools who pass "
            "the state-level NMMSS selection test in Class 8, with parental income up to Rs. 3,50,000 per annum."
        ),
        "benefits": "Rs. 12,000 per annum (Rs. 1,000/month) from Class 9 to Class 12.",
        "documents_json": json.dumps([
            "NMMSS selection qualification details",
            "Parental income certificate",
            "Previous class marksheet (minimum qualifying score for renewal)",
            "Aadhaar-seeded bank account",
        ]),
        "application_process_json": json.dumps([
            "Appear for the State NMMSS examination through your school",
            "Selected students register and claim scholarship annually on scholarships.gov.in",
        ]),
        "deadline": "Not fixed in offline cache — check scholarships.gov.in and State SCERT exam notifications",
        "official_url": "https://scholarships.gov.in/",
        "source_info": "Dept. of School Education & Literacy, Ministry of Education",
        "source_url": "https://www.education.gov.in/",
        "verification_status": "verified",
        "last_verified": VERIFIED_DATE,
    },
    {
        "slug": "nsp-mcm-minorities-technical",
        "name": "Merit-cum-Means Scholarship for Professional & Technical Courses (B.Tech / Minorities)",
        "education_level": "undergraduate",
        "state": "All India",
        "category": "Minorities / Technical",
        "family_income_max": 250000,
        "scholarship_type": "B.Tech & Technical / Minority Support",
        "application_status": "Requires NSP Portal Verification",
        "eligibility": (
            "Students from notified minority communities pursuing technical/professional undergraduate "
            "or postgraduate courses (including B.Tech / Engineering) with >=50% marks and family income <= Rs. 2,50,000."
        ),
        "benefits": "Course fee reimbursement (up to official ceiling) and maintenance allowance (verify active fresh/renewal window on NSP).",
        "documents_json": json.dumps([
            "Community self-declaration / minority certificate",
            "Income certificate & qualifying marksheet",
            "Institute bonafide & Aadhaar-seeded bank account",
        ]),
        "application_process_json": json.dumps([
            "Check current scheme availability on scholarships.gov.in",
            "Submit application via OTR and complete institute verification",
        ]),
        "deadline": "Requires verification — check scholarships.gov.in for current status",
        "official_url": "https://scholarships.gov.in/",
        "source_info": "Ministry of Minority Affairs",
        "source_url": "https://www.minorityaffairs.gov.in/",
        "verification_status": "requires_verification",
        "last_verified": VERIFIED_DATE,
    },
]


def seed_database(db: Session) -> None:
    """
    Idempotently seeds and updates curated schemes and scholarships without deleting
    user data, strictly enforcing official-source verification gates.
    """
    existing_schemes = {s.slug: s for s in db.query(Scheme).all()}
    for raw in SCHEMES_DATA:
        item = dict(raw)
        item["verification_status"] = enforce_verification_status(
            item["verification_status"],
            item["official_url"],
            item["source_url"],
            last_verified=item.get("last_verified", ""),
        )
        if item["slug"] in existing_schemes:
            row = existing_schemes[item["slug"]]
            for k, v in item.items():
                setattr(row, k, v)
        else:
            db.add(Scheme(**item))

    existing_scholarships = {s.slug: s for s in db.query(Scholarship).all()}
    for raw in SCHOLARSHIPS_DATA:
        item = dict(raw)
        item["verification_status"] = enforce_verification_status(
            item["verification_status"],
            item["official_url"],
            item["source_url"],
            item.get("deadline", ""),
            last_verified=item.get("last_verified", ""),
        )
        if item["slug"] in existing_scholarships:
            row = existing_scholarships[item["slug"]]
            for k, v in item.items():
                setattr(row, k, v)
        else:
            db.add(Scholarship(**item))

    db.commit()
