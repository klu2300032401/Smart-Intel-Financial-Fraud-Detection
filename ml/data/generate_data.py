import pandas as pd
import numpy as np
import os
from datetime import datetime, timedelta

def generate_synthetic_data(num_records=5000, seed=42):
    np.random.seed(seed)
    
    # 1. Base lists for generation
    first_names = ['John', 'Jane', 'Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona', 'George', 'Hannah', 
                   'Ian', 'Julia', 'Kevin', 'Laura', 'Michael', 'Nina', 'Oscar', 'Penelope', 'Quinn', 'Rachel',
                   'Sam', 'Tina', 'Victor', 'Wendy', 'Xavier', 'Yolanda', 'Zachary']
    last_names = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Garcia', 'Rodriguez', 'Wilson',
                  'Martinez', 'Anderson', 'Taylor', 'Thomas', 'Hernandez', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White']
    
    merchants = {
        'Retail': ['Target Stores', 'Walmart Inc', 'Apex Electronics', 'Costco Wholesale', 'Amaze Shopping'],
        'Travel': ['Delta Airlines', 'Expedia Booking', 'Uber Rides', 'Hilton Hotels', 'Amtrak Rail'],
        'Dining': ['Starbucks Coffee', 'Fresh Bites Cafe', 'McDonalds Corp', 'Olive Garden', 'Subway Eats'],
        'Entertainment': ['Netflix Stream', 'Spotify Music', 'Ticketmaster Event', 'Steam Games', 'Regal Cinemas'],
        'Finance': ['Crypto Exchange Co', 'Brokerage Firm Inc', 'Mutual Funds Depot', 'Gold Bullion Sales'],
        'E-Commerce': ['Amaze Shopping', 'E-Store International', 'Boutique Fashion', 'Tech Outlet Store']
    }
    
    locations = ['New York, US', 'London, UK', 'Berlin, DE', 'Paris, FR', 'Tokyo, JP', 'Delhi, IN', 'Mumbai, IN', 'Sydney, AU', 'Toronto, CA']
    payment_methods = ['Credit Card', 'Debit Card', 'Bank Wire', 'Paypal', 'ATM']
    transaction_types = ['Purchase', 'Withdrawal', 'Transfer', 'Deposit']
    device_types = ['Mobile', 'Desktop', 'Tablet', 'ATM Machine']
    
    # Create customers list (unique identifiers and names)
    customers = []
    for i in range(1, 201):
        cust_id = f"CUST-{1000 + i}"
        cust_name = f"{np.random.choice(first_names)} {np.random.choice(last_names)}"
        customers.append((cust_id, cust_name))
    
    data = []
    base_time = datetime.now() - timedelta(days=30)
    
    for i in range(num_records):
        # Pick random customer
        cust_id, cust_name = customers[np.random.choice(len(customers))]
        
        # Base distributions for amounts
        category = np.random.choice(list(merchants.keys()))
        merchant = np.random.choice(merchants[category])
        
        # Amount distribution based on category
        if category == 'Finance':
            amount = np.random.exponential(scale=1500.0) + 100.0
        elif category == 'Travel':
            amount = np.random.exponential(scale=450.0) + 50.0
        elif category == 'Dining':
            amount = np.random.exponential(scale=25.0) + 5.0
        else:
            amount = np.random.exponential(scale=80.0) + 10.0
            
        amount = round(amount, 2)
        
        # Payment details
        if category == 'Finance':
            payment_method = 'Bank Wire'
            txn_type = 'Transfer'
        elif category == 'Dining' or category == 'Entertainment':
            payment_method = np.random.choice(['Credit Card', 'Debit Card', 'Paypal'])
            txn_type = 'Purchase'
        else:
            payment_method = np.random.choice(payment_methods)
            txn_type = 'Withdrawal' if payment_method == 'ATM' else 'Purchase'
            
        device = 'ATM Machine' if payment_method == 'ATM' else np.random.choice(['Mobile', 'Desktop', 'Tablet'])
        location = np.random.choice(locations)
        
        # Timestamps spread over past 30 days
        txn_time = base_time + timedelta(
            days=np.random.randint(0, 30),
            hours=np.random.randint(0, 24),
            minutes=np.random.randint(0, 60),
            seconds=np.random.randint(0, 60)
        )
        
        # Create unique transaction ID
        txn_id = f"TXN-{100000 + i:X}"
        
        # 2. Inject Fraud Rules (Target Column 'is_fraud')
        # Default fraud probability is low (2%)
        fraud_prob = 0.02
        hour = txn_time.hour
        
        # Rule 1: High amounts have higher risk
        if amount > 5000:
            fraud_prob += 0.40
        elif amount > 2000:
            fraud_prob += 0.20
            
        # Rule 2: Late night transactions (11 PM - 4 AM) are riskier
        if hour >= 23 or hour <= 4:
            fraud_prob += 0.15
            # Night + high amount is very risky
            if amount > 1000:
                fraud_prob += 0.25
                
        # Rule 3: High risk categories & methods (e.g. Bank Wire Transfer for Finance)
        if txn_type == 'Transfer' and payment_method == 'Bank Wire' and amount > 3000:
            fraud_prob += 0.20
            
        # Rule 4: ATM Max Cashout anomalies
        if payment_method == 'ATM' and amount > 400:
            # Maximum limits have a slight fraud risk increase
            fraud_prob += 0.10
            
        # Rule 5: Specific high-risk locations
        if location in ['London, UK', 'Tokyo, JP'] and hour <= 4:
            fraud_prob += 0.10
            
        # Decide if fraud based on probability
        is_fraud = 1 if np.random.rand() < fraud_prob else 0
        
        data.append({
            'customer_id': cust_id,
            'customer_name': cust_name,
            'amount': amount,
            'merchant_name': merchant,
            'merchant_category': category,
            'transaction_type': txn_type,
            'payment_method': payment_method,
            'device_type': device,
            'location': location,
            'transaction_time': txn_time.strftime('%Y-%m-%d %H:%M:%S'),
            'transaction_id': txn_id,
            'is_fraud': is_fraud
        })
        
    df = pd.DataFrame(data)
    return df

if __name__ == "__main__":
    print("Generating synthetic financial transactions dataset...")
    df = generate_synthetic_data(num_records=6000)
    
    # Create directory if it doesn't exist
    os.makedirs(os.path.dirname(os.path.abspath(__file__)), exist_ok=True)
    csv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "transactions_dataset.csv")
    
    df.to_csv(csv_path, index=False)
    print(f"Dataset generated and saved successfully to: {csv_path}")
    print(f"Total Rows: {len(df)}")
    print(f"Genuine Transactions: {len(df[df['is_fraud'] == 0])}")
    print(f"Fraudulent Transactions: {len(df[df['is_fraud'] == 1])} ({len(df[df['is_fraud'] == 1])/len(df)*100:.2f}%)")
