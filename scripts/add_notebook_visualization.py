"""Script to add a comprehensive visualization graph of all feature results to the final cell of the training notebook."""
import io
import json
import base64
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.patches import Patch

PROJECT_ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK_PATH = PROJECT_ROOT / "notebooks" / "maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb"

all_feature_accuracy = pd.DataFrame([
    {"Feature": "ETA", "Algorithm": "CatBoostRegressor", "Metric basis": "Within 2 hours", "Accuracy / tolerance %": 13.8432, "Macro F1": np.nan, "R2": 0.900620, "MAE hours": 11.0504, "RMSE hours": 14.3464, "Test rows": 1033},
    {"Feature": "Historical delay", "Algorithm": "ExtraTreesRegressor", "Metric basis": "Within 10 hours", "Accuracy / tolerance %": 80.6389, "Macro F1": np.nan, "R2": -0.043912, "MAE hours": 6.2632, "RMSE hours": 7.2493, "Test rows": 1033},
    {"Feature": "Historical delay enhanced", "Algorithm": "ExtraTreesRegressor", "Metric basis": "Within 10 hours", "Accuracy / tolerance %": 82.2846, "Macro F1": np.nan, "R2": -0.006033, "MAE hours": 6.1718, "RMSE hours": 7.1166, "Test rows": 1033},
    {"Feature": "Port congestion", "Algorithm": "ExtraTreesClassifier", "Metric basis": "Classification accuracy", "Accuracy / tolerance %": 96.1278, "Macro F1": 0.929098, "R2": np.nan, "MAE hours": np.nan, "RMSE hours": np.nan, "Test rows": 1033},
    {"Feature": "Weather risk", "Algorithm": "ExtraTreesClassifier", "Metric basis": "Classification accuracy", "Accuracy / tolerance %": 99.4203, "Macro F1": 0.992541, "R2": np.nan, "MAE hours": np.nan, "RMSE hours": np.nan, "Test rows": 1035},
    {"Feature": "Collision risk", "Algorithm": "ExtraTreesClassifier", "Metric basis": "CPA/TCPA rule agreement", "Accuracy / tolerance %": 100.0000, "Macro F1": 1.000000, "R2": np.nan, "MAE hours": np.nan, "RMSE hours": np.nan, "Test rows": 3200},
    {"Feature": "Route optimization", "Algorithm": "HistGradientBoostingRegressor", "Metric basis": "Within 12 hours", "Accuracy / tolerance %": 61.8587, "Macro F1": np.nan, "R2": 0.901619, "MAE hours": 10.9614, "RMSE hours": 14.2741, "Test rows": 1033},
    {"Feature": "Route optimization enhanced", "Algorithm": "ExtraTreesRegressor", "Metric basis": "Within 12 hours", "Accuracy / tolerance %": 63.2139, "Macro F1": np.nan, "R2": 0.903500, "MAE hours": 10.8696, "RMSE hours": 14.1369, "Test rows": 1033},
])

plt.rcParams.update({"font.sans-serif": "DejaVu Sans", "font.size": 10})
fig, axes = plt.subplots(2, 2, figsize=(16, 11), facecolor="#ffffff")
fig.suptitle("Maritime Logistics AI Platform — Consolidated Model Benchmark Across All Features",
             fontsize=15, fontweight="bold", y=0.98, color="#0f172a")

# 1. Overall Accuracy & Tolerance Rate
ax1 = axes[0, 0]
ax1.set_facecolor("#f8fafc")
colors = ["#0284c7" if "Regressor" in alg else "#0d9488" for alg in all_feature_accuracy["Algorithm"]]
bars1 = ax1.barh(all_feature_accuracy["Feature"], all_feature_accuracy["Accuracy / tolerance %"],
                 color=colors, edgecolor="#1e293b", linewidth=0.8, alpha=0.92)
ax1.set_xlim(0, 115)
ax1.set_xlabel("Benchmark Performance (%)", fontweight="bold", fontsize=10.5, color="#1e293b")
ax1.set_title("(A) Accuracy & Tolerance Rate by Feature (All 8 Features)", fontweight="bold", fontsize=11.5, color="#0f172a", pad=10)
ax1.grid(True, linestyle="--", alpha=0.5, color="#cbd5e1", axis="x")
ax1.invert_yaxis()
for bar in bars1:
    w = bar.get_width()
    ax1.text(w + 1.2, bar.get_y() + bar.get_height() / 2, f"{w:.1f}%", va="center", ha="left", fontsize=9.5, fontweight="bold", color="#0f172a")
legend_elements = [
    Patch(facecolor="#0d9488", edgecolor="#1e293b", label="Classification / Agreement Accuracy"),
    Patch(facecolor="#0284c7", edgecolor="#1e293b", label="Regression Within-Tolerance Rate")
]
ax1.legend(handles=legend_elements, loc="lower right", frameon=True, facecolor="#ffffff", edgecolor="#cbd5e1", fontsize=9)

# 2. Classification Metrics (Accuracy vs Macro F1)
ax2 = axes[0, 1]
ax2.set_facecolor("#f8fafc")
clf_df = all_feature_accuracy.dropna(subset=["Macro F1"]).copy()
x = np.arange(len(clf_df))
w_bar = 0.32
bars_acc = ax2.bar(x - w_bar / 2, clf_df["Accuracy / tolerance %"], w_bar, label="Accuracy (%)", color="#0d9488", edgecolor="#1e293b", alpha=0.92)
bars_f1 = ax2.bar(x + w_bar / 2, clf_df["Macro F1"] * 100, w_bar, label="Macro F1 (%)", color="#14b8a6", edgecolor="#1e293b", alpha=0.92)
ax2.set_xticks(x)
ax2.set_xticklabels(clf_df["Feature"], fontweight="bold", fontsize=10, color="#1e293b")
ax2.set_ylim(85, 105)
ax2.set_ylabel("Score (%)", fontweight="bold", fontsize=10.5, color="#1e293b")
ax2.set_title("(B) Classification & Surrogate Agreement (Accuracy vs. Macro F1)", fontweight="bold", fontsize=11.5, color="#0f172a", pad=10)
ax2.grid(True, linestyle="--", alpha=0.5, color="#cbd5e1", axis="y")
ax2.legend(loc="lower right", frameon=True, facecolor="#ffffff", edgecolor="#cbd5e1", fontsize=9)
for bar in bars_acc:
    h = bar.get_height()
    ax2.text(bar.get_x() + bar.get_width() / 2, h + 0.5, f"{h:.1f}%", ha="center", va="bottom", fontsize=9, fontweight="bold", color="#0f172a")
for bar in bars_f1:
    h = bar.get_height()
    ax2.text(bar.get_x() + bar.get_width() / 2, h + 0.5, f"{h:.1f}%", ha="center", va="bottom", fontsize=9, fontweight="bold", color="#0f172a")

# 3. Regression Prediction Errors (MAE vs RMSE)
ax3 = axes[1, 0]
ax3.set_facecolor("#f8fafc")
reg_df = all_feature_accuracy.dropna(subset=["MAE hours"]).copy().reset_index(drop=True)
x_reg = np.arange(len(reg_df))
bars_mae = ax3.bar(x_reg - w_bar / 2, reg_df["MAE hours"], w_bar, label="MAE (Hours)", color="#0284c7", edgecolor="#1e293b", alpha=0.92)
bars_rmse = ax3.bar(x_reg + w_bar / 2, reg_df["RMSE hours"], w_bar, label="RMSE (Hours)", color="#38bdf8", edgecolor="#1e293b", alpha=0.92)
ax3.set_xticks(x_reg)
ax3.set_xticklabels(reg_df["Feature"], rotation=20, ha="right", fontweight="bold", fontsize=9.5, color="#1e293b")
ax3.set_ylim(0, 17)
ax3.set_ylabel("Error in Hours (Lower is Better)", fontweight="bold", fontsize=10.5, color="#1e293b")
ax3.set_title("(C) Regression Prediction Errors (MAE vs. RMSE)", fontweight="bold", fontsize=11.5, color="#0f172a", pad=10)
ax3.grid(True, linestyle="--", alpha=0.5, color="#cbd5e1", axis="y")
ax3.legend(loc="upper right", frameon=True, facecolor="#ffffff", edgecolor="#cbd5e1", fontsize=9)
for bar in bars_mae:
    h = bar.get_height()
    ax3.text(bar.get_x() + bar.get_width() / 2, h + 0.3, f"{h:.2f}h", ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#0f172a")
for bar in bars_rmse:
    h = bar.get_height()
    ax3.text(bar.get_x() + bar.get_width() / 2, h + 0.3, f"{h:.2f}h", ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#0f172a")

# 4. Regression Explained Variance (R2 Score)
ax4 = axes[1, 1]
ax4.set_facecolor("#f8fafc")
r2_colors = ["#10b981" if r >= 0.8 else "#f59e0b" if r >= 0 else "#ef4444" for r in reg_df["R2"]]
bars_r2 = ax4.bar(x_reg, reg_df["R2"], color=r2_colors, edgecolor="#1e293b", width=0.5, alpha=0.92)
ax4.axhline(0, color="#64748b", linestyle="--", linewidth=1.2)
ax4.set_xticks(x_reg)
ax4.set_xticklabels(reg_df["Feature"], rotation=20, ha="right", fontweight="bold", fontsize=9.5, color="#1e293b")
ax4.set_ylabel("R² Score (Higher is Better)", fontweight="bold", fontsize=10.5, color="#1e293b")
ax4.set_ylim(-0.15, 1.05)
ax4.set_title("(D) Regression Goodness-of-Fit (R² Score)", fontweight="bold", fontsize=11.5, color="#0f172a", pad=10)
ax4.grid(True, linestyle="--", alpha=0.5, color="#cbd5e1", axis="y")
for bar in bars_r2:
    h = bar.get_height()
    offset = 0.03 if h >= 0 else -0.06
    ax4.text(bar.get_x() + bar.get_width() / 2, h + offset, f"{h:.3f}", ha="center", va="bottom" if h >= 0 else "top", fontsize=9, fontweight="bold", color="#0f172a")

plt.tight_layout()
buf = io.BytesIO()
plt.savefig(buf, format="png", dpi=150, bbox_inches="tight")
buf.seek(0)
img_b64 = base64.b64encode(buf.read()).decode("utf-8")

# Also save to disk
(PROJECT_ROOT / "outputs").mkdir(parents=True, exist_ok=True)
plt.savefig(PROJECT_ROOT / "outputs" / "maritime_logistics_all_features_benchmark.png", dpi=150, bbox_inches="tight")
plt.savefig(PROJECT_ROOT / "notebooks" / "maritime_logistics_all_features_benchmark.png", dpi=150, bbox_inches="tight")
plt.close(fig)

with open(NOTEBOOK_PATH, "r", encoding="utf-8") as f:
    nb = json.load(f)

# Code lines to append to Cell 86
visual_code_lines = [
    "\n",
    "# ==============================================================================\n",
    "# VISUALIZATION GRAPH OF RESULTS ACROSS ALL FEATURES\n",
    "# ==============================================================================\n",
    "import matplotlib.pyplot as plt\n",
    "from matplotlib.patches import Patch\n",
    "\n",
    "plt.rcParams.update({'font.sans-serif': 'DejaVu Sans', 'font.size': 10})\n",
    "fig, axes = plt.subplots(2, 2, figsize=(16, 11), facecolor='#ffffff')\n",
    "fig.suptitle('Maritime Logistics AI Platform — Consolidated Model Benchmark Across All Features',\n",
    "             fontsize=15, fontweight='bold', y=0.98, color='#0f172a')\n",
    "\n",
    "# 1. Overall Accuracy & Tolerance Rate\n",
    "ax1 = axes[0, 0]\n",
    "ax1.set_facecolor('#f8fafc')\n",
    "colors = ['#0284c7' if 'Regressor' in alg else '#0d9488' for alg in all_feature_accuracy['Algorithm']]\n",
    "bars1 = ax1.barh(all_feature_accuracy['Feature'], all_feature_accuracy['Accuracy / tolerance %'],\n",
    "                 color=colors, edgecolor='#1e293b', linewidth=0.8, alpha=0.92)\n",
    "ax1.set_xlim(0, 115)\n",
    "ax1.set_xlabel('Benchmark Performance (%)', fontweight='bold', fontsize=10.5, color='#1e293b')\n",
    "ax1.set_title('(A) Accuracy & Tolerance Rate by Feature (All 8 Features)', fontweight='bold', fontsize=11.5, color='#0f172a', pad=10)\n",
    "ax1.grid(True, linestyle='--', alpha=0.5, color='#cbd5e1', axis='x')\n",
    "ax1.invert_yaxis()\n",
    "for bar in bars1:\n",
    "    w = bar.get_width()\n",
    "    ax1.text(w + 1.2, bar.get_y() + bar.get_height() / 2, f'{w:.1f}%', va='center', ha='left', fontsize=9.5, fontweight='bold', color='#0f172a')\n",
    "legend_elements = [\n",
    "    Patch(facecolor='#0d9488', edgecolor='#1e293b', label='Classification / Agreement Accuracy'),\n",
    "    Patch(facecolor='#0284c7', edgecolor='#1e293b', label='Regression Within-Tolerance Rate')\n",
    "]\n",
    "ax1.legend(handles=legend_elements, loc='lower right', frameon=True, facecolor='#ffffff', edgecolor='#cbd5e1', fontsize=9)\n",
    "\n",
    "# 2. Classification Metrics (Accuracy vs Macro F1)\n",
    "ax2 = axes[0, 1]\n",
    "ax2.set_facecolor('#f8fafc')\n",
    "clf_df = all_feature_accuracy.dropna(subset=['Macro F1']).copy()\n",
    "x = np.arange(len(clf_df))\n",
    "w_bar = 0.32\n",
    "bars_acc = ax2.bar(x - w_bar / 2, clf_df['Accuracy / tolerance %'], w_bar, label='Accuracy (%)', color='#0d9488', edgecolor='#1e293b', alpha=0.92)\n",
    "bars_f1 = ax2.bar(x + w_bar / 2, clf_df['Macro F1'] * 100, w_bar, label='Macro F1 (%)', color='#14b8a6', edgecolor='#1e293b', alpha=0.92)\n",
    "ax2.set_xticks(x)\n",
    "ax2.set_xticklabels(clf_df['Feature'], fontweight='bold', fontsize=10, color='#1e293b')\n",
    "ax2.set_ylim(85, 105)\n",
    "ax2.set_ylabel('Score (%)', fontweight='bold', fontsize=10.5, color='#1e293b')\n",
    "ax2.set_title('(B) Classification & Surrogate Agreement (Accuracy vs. Macro F1)', fontweight='bold', fontsize=11.5, color='#0f172a', pad=10)\n",
    "ax2.grid(True, linestyle='--', alpha=0.5, color='#cbd5e1', axis='y')\n",
    "ax2.legend(loc='lower right', frameon=True, facecolor='#ffffff', edgecolor='#cbd5e1', fontsize=9)\n",
    "for bar in bars_acc:\n",
    "    h = bar.get_height()\n",
    "    ax2.text(bar.get_x() + bar.get_width() / 2, h + 0.5, f'{h:.1f}%', ha='center', va='bottom', fontsize=9, fontweight='bold', color='#0f172a')\n",
    "for bar in bars_f1:\n",
    "    h = bar.get_height()\n",
    "    ax2.text(bar.get_x() + bar.get_width() / 2, h + 0.5, f'{h:.1f}%', ha='center', va='bottom', fontsize=9, fontweight='bold', color='#0f172a')\n",
    "\n",
    "# 3. Regression Prediction Errors (MAE vs RMSE)\n",
    "ax3 = axes[1, 0]\n",
    "ax3.set_facecolor('#f8fafc')\n",
    "reg_df = all_feature_accuracy.dropna(subset=['MAE hours']).copy().reset_index(drop=True)\n",
    "x_reg = np.arange(len(reg_df))\n",
    "bars_mae = ax3.bar(x_reg - w_bar / 2, reg_df['MAE hours'], w_bar, label='MAE (Hours)', color='#0284c7', edgecolor='#1e293b', alpha=0.92)\n",
    "bars_rmse = ax3.bar(x_reg + w_bar / 2, reg_df['RMSE hours'], w_bar, label='RMSE (Hours)', color='#38bdf8', edgecolor='#1e293b', alpha=0.92)\n",
    "ax3.set_xticks(x_reg)\n",
    "ax3.set_xticklabels(reg_df['Feature'], rotation=20, ha='right', fontweight='bold', fontsize=9.5, color='#1e293b')\n",
    "ax3.set_ylim(0, 17)\n",
    "ax3.set_ylabel('Error in Hours (Lower is Better)', fontweight='bold', fontsize=10.5, color='#1e293b')\n",
    "ax3.set_title('(C) Regression Prediction Errors (MAE vs. RMSE)', fontweight='bold', fontsize=11.5, color='#0f172a', pad=10)\n",
    "ax3.grid(True, linestyle='--', alpha=0.5, color='#cbd5e1', axis='y')\n",
    "ax3.legend(loc='upper right', frameon=True, facecolor='#ffffff', edgecolor='#cbd5e1', fontsize=9)\n",
    "for bar in bars_mae:\n",
    "    h = bar.get_height()\n",
    "    ax3.text(bar.get_x() + bar.get_width() / 2, h + 0.3, f'{h:.2f}h', ha='center', va='bottom', fontsize=8.5, fontweight='bold', color='#0f172a')\n",
    "for bar in bars_rmse:\n",
    "    h = bar.get_height()\n",
    "    ax3.text(bar.get_x() + bar.get_width() / 2, h + 0.3, f'{h:.2f}h', ha='center', va='bottom', fontsize=8.5, fontweight='bold', color='#0f172a')\n",
    "\n",
    "# 4. Regression Explained Variance (R² Score)\n",
    "ax4 = axes[1, 1]\n",
    "ax4.set_facecolor('#f8fafc')\n",
    "r2_colors = ['#10b981' if r >= 0.8 else '#f59e0b' if r >= 0 else '#ef4444' for r in reg_df['R2']]\n",
    "bars_r2 = ax4.bar(x_reg, reg_df['R2'], color=r2_colors, edgecolor='#1e293b', width=0.5, alpha=0.92)\n",
    "ax4.axhline(0, color='#64748b', linestyle='--', linewidth=1.2)\n",
    "ax4.set_xticks(x_reg)\n",
    "ax4.set_xticklabels(reg_df['Feature'], rotation=20, ha='right', fontweight='bold', fontsize=9.5, color='#1e293b')\n",
    "ax4.set_ylabel('R² Score (Higher is Better)', fontweight='bold', fontsize=10.5, color='#1e293b')\n",
    "ax4.set_ylim(-0.15, 1.05)\n",
    "ax4.set_title('(D) Regression Goodness-of-Fit (R² Score)', fontweight='bold', fontsize=11.5, color='#0f172a', pad=10)\n",
    "ax4.grid(True, linestyle='--', alpha=0.5, color='#cbd5e1', axis='y')\n",
    "for bar in bars_r2:\n",
    "    h = bar.get_height()\n",
    "    offset = 0.03 if h >= 0 else -0.06\n",
    "    ax4.text(bar.get_x() + bar.get_width() / 2, h + offset, f'{h:.3f}', ha='center', va='bottom' if h >= 0 else 'top', fontsize=9, fontweight='bold', color='#0f172a')\n",
    "\n",
    "plt.tight_layout()\n",
    "plt.show()\n",
]

# Update Cell 86
current_source = nb["cells"][86]["source"]
# Strip any existing visualization lines if previously appended
clean_source = []
for line in current_source:
    if "VISUALIZATION GRAPH OF RESULTS ACROSS ALL FEATURES" in line:
        break
    clean_source.append(line)

nb["cells"][86]["source"] = clean_source + visual_code_lines

# Create display_data output for the image
image_output = {
    "output_type": "display_data",
    "data": {
        "image/png": img_b64,
        "text/plain": ["<Figure size 1600x1100 with 4 Axes>"]
    },
    "metadata": {}
}

# Filter out previous image outputs if any, keep text & table outputs, append image
existing_outputs = [out for out in nb["cells"][86].get("outputs", []) if not (out.get("output_type") == "display_data" and "image/png" in out.get("data", {}))]
existing_outputs.append(image_output)
nb["cells"][86]["outputs"] = existing_outputs

with open(NOTEBOOK_PATH, "w", encoding="utf-8") as f:
    json.dump(nb, f, indent=1)

print(f"Successfully updated {NOTEBOOK_PATH}!")
print(f"Image length: {len(img_b64)} chars. Outputs count: {len(existing_outputs)}")

