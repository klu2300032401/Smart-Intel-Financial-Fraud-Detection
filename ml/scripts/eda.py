import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import os
import sys

def run_eda(csv_path, output_dir):
    print(f"Reading dataset from: {csv_path}")
    df = pd.read_csv(csv_path)
    
    os.makedirs(output_dir, exist_ok=True)
    print(f"Saving plots to: {output_dir}")
    
    # Set styling
    sns.set_theme(style="darkgrid")
    plt.rcParams['figure.facecolor'] = '#0f172a' # Dark slate slate theme matching dashboard
    plt.rcParams['axes.facecolor'] = '#1e293b'
    plt.rcParams['text.color'] = '#f8fafc'
    plt.rcParams['axes.labelcolor'] = '#94a3b8'
    plt.rcParams['xtick.color'] = '#94a3b8'
    plt.rcParams['ytick.color'] = '#94a3b8'
    
    # 1. Bar Chart: Fraud vs Genuine Count
    plt.figure(figsize=(6, 5))
    ax = sns.countplot(x='is_fraud', data=df, palette=['#10b981', '#ef4444'])
    plt.title('Transaction Classification Distribution', fontsize=14, pad=15, color='#f8fafc')
    plt.xlabel('Transaction State (0: Genuine, 1: Fraud)', fontsize=12)
    plt.ylabel('Count', fontsize=12)
    plt.xticks([0, 1], ['Genuine', 'Fraudulent'])
    for p in ax.patches:
        ax.annotate(f'{int(p.get_height())}', (p.get_x() + p.get_width() / 2., p.get_height()),
                    ha='center', va='center', xytext=(0, 8), textcoords='offset points', color='#f8fafc')
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "fraud_counts.png"), facecolor='#0f172a')
    plt.close()
    
    # 2. Pie Chart: Fraud Ratios by Payment Method
    plt.figure(figsize=(7, 6))
    fraud_df = df[df['is_fraud'] == 1]
    pm_counts = fraud_df['payment_method'].value_counts()
    colors = ['#f43f5e', '#ec4899', '#d946ef', '#a855f7', '#8b5cf6']
    plt.pie(pm_counts, labels=pm_counts.index, autopct='%1.1f%%', startangle=140, 
            colors=colors[:len(pm_counts)], textprops={'color': '#f8fafc', 'fontsize': 11})
    plt.title('Fraud Cases Distribution by Payment Method', fontsize=14, pad=15, color='#f8fafc')
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "fraud_payment_methods.png"), facecolor='#0f172a')
    plt.close()
    
    # 3. Histogram: Amount Distribution (log scale for amounts)
    plt.figure(figsize=(9, 5))
    sns.histplot(data=df, x='amount', hue='is_fraud', element='step', stat='density', common_norm=False, 
                 palette=['#10b981', '#ef4444'], log_scale=True, alpha=0.4)
    plt.title('Log-scaled Transaction Amount Densities', fontsize=14, pad=15, color='#f8fafc')
    plt.xlabel('Transaction Amount ($) - Log Scaled', fontsize=12)
    plt.ylabel('Density', fontsize=12)
    plt.legend(title='Fraud State', labels=['Fraudulent', 'Genuine'])
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "amount_distribution.png"), facecolor='#0f172a')
    plt.close()
    
    # 4. Hourly Distribution (Fraud vs Genuine)
    df['hour'] = pd.to_datetime(df['transaction_time']).dt.hour
    plt.figure(figsize=(9, 5))
    sns.lineplot(data=df.groupby(['hour', 'is_fraud']).size().reset_index(name='count'), 
                 x='hour', y='count', hue='is_fraud', palette=['#10b981', '#ef4444'], marker='o', linewidth=2.5)
    plt.title('Temporal Audit: Transactions volume by hour of day', fontsize=14, pad=15, color='#f8fafc')
    plt.xlabel('Hour of Day (0 - 23)', fontsize=12)
    plt.ylabel('Transaction Count', fontsize=12)
    plt.legend(title='Fraud State', labels=['Genuine', 'Fraudulent'])
    plt.xticks(range(0, 24, 2))
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "temporal_distribution.png"), facecolor='#0f172a')
    plt.close()
    
    # 5. Correlation Heatmap
    # Temp label encoding to find correlations
    corr_df = df.copy()
    categorical_cols = ['merchant_category', 'payment_method', 'device_type', 'location']
    for col in categorical_cols:
        corr_df[col] = corr_df[col].astype('category').cat.codes
    
    # Calculate Correlation
    corr_matrix = corr_df[['amount', 'hour', 'merchant_category', 'payment_method', 'device_type', 'location', 'is_fraud']].corr()
    
    plt.figure(figsize=(8, 6))
    sns.heatmap(corr_matrix, annot=True, cmap='coolwarm', fmt=".2f", vmin=-1, vmax=1, center=0,
                annot_kws={'size': 10}, cbar_kws={'shrink': 0.8})
    plt.title('Feature Correlation Heatmap', fontsize=14, pad=15, color='#f8fafc')
    plt.tight_layout()
    plt.savefig(os.path.join(output_dir, "correlation_heatmap.png"), facecolor='#0f172a')
    plt.close()
    
    print("All EDA charts generated successfully.")

if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    csv_file = os.path.join(base_dir, "data", "transactions_dataset.csv")
    
    # Save local plots in CAPSTONE/ml/plots
    local_output = os.path.join(base_dir, "plots")
    run_eda(csv_file, local_output)
    
    # If artifact directory was passed, copy there too
    if len(sys.argv) > 1:
        artifact_dir = sys.argv[1]
        print(f"Also copying plots to artifact folder: {artifact_dir}")
        run_eda(csv_file, artifact_dir)
