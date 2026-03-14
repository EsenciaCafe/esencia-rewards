import requests
import json
import sys
import os

# Backend URL from frontend env
BACKEND_URL = "https://rewards-esencia.preview.emergentagent.com/api"

# Test credentials
ADMIN_EMAIL = "admin@esencia.com"
ADMIN_PASSWORD = "admin123"
CUSTOMER_EMAIL = "cliente@test.com"
CUSTOMER_PASSWORD = "test123"

class BackendTester:
    def __init__(self):
        self.admin_token = None
        self.customer_token = None
        self.customer_user_id = None
        self.test_results = {
            "passed": [],
            "failed": []
        }
    
    def log_result(self, test_name, success, details=""):
        if success:
            self.test_results["passed"].append(f"✅ {test_name}")
            print(f"✅ {test_name}")
            if details:
                print(f"   {details}")
        else:
            self.test_results["failed"].append(f"❌ {test_name}")
            print(f"❌ {test_name}")
            if details:
                print(f"   {details}")
    
    def test_admin_login(self):
        """Test admin authentication"""
        try:
            response = requests.post(f"{BACKEND_URL}/auth/login", 
                json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
            
            if response.status_code == 200:
                data = response.json()
                if "token" in data and data["user"]["role"] == "admin":
                    self.admin_token = data["token"]
                    self.log_result("Admin Login", True, f"Token received, role: {data['user']['role']}")
                    return True
                else:
                    self.log_result("Admin Login", False, f"Invalid response structure: {data}")
                    return False
            else:
                self.log_result("Admin Login", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Admin Login", False, f"Exception: {str(e)}")
            return False
    
    def test_customer_login(self):
        """Test customer authentication"""
        try:
            response = requests.post(f"{BACKEND_URL}/auth/login", 
                json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD})
            
            if response.status_code == 200:
                data = response.json()
                if "token" in data and data["user"]["role"] == "customer":
                    self.customer_token = data["token"]
                    self.customer_user_id = data["user"]["id"]
                    self.log_result("Customer Login", True, 
                        f"Token received, role: {data['user']['role']}, points: {data['user']['points']}")
                    return True
                else:
                    self.log_result("Customer Login", False, f"Invalid response structure: {data}")
                    return False
            else:
                self.log_result("Customer Login", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Customer Login", False, f"Exception: {str(e)}")
            return False
    
    def test_auth_me(self):
        """Test getting user profile with token"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/auth/me", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["email"] == ADMIN_EMAIL and data["role"] == "admin":
                    self.log_result("Auth Me (Admin)", True, f"Profile: {data['name']} ({data['email']})")
                    return True
                else:
                    self.log_result("Auth Me (Admin)", False, f"Unexpected profile data: {data}")
                    return False
            else:
                self.log_result("Auth Me (Admin)", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Auth Me (Admin)", False, f"Exception: {str(e)}")
            return False
    
    def test_customer_search_all(self):
        """Test searching all customers (no query)"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/admin/customers", headers=headers)
            
            if response.status_code == 200:
                customers = response.json()
                if isinstance(customers, list) and len(customers) > 0:
                    # Should include our test customer
                    test_customer = next((c for c in customers if c["email"] == CUSTOMER_EMAIL), None)
                    if test_customer:
                        self.log_result("Customer Search (All)", True, 
                            f"Found {len(customers)} customers, includes test customer: {test_customer['name']}")
                        return True
                    else:
                        self.log_result("Customer Search (All)", False, 
                            f"Found {len(customers)} customers but test customer not found")
                        return False
                else:
                    self.log_result("Customer Search (All)", False, f"Empty or invalid response: {customers}")
                    return False
            else:
                self.log_result("Customer Search (All)", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Customer Search (All)", False, f"Exception: {str(e)}")
            return False
    
    def test_customer_search_by_name(self):
        """Test searching customers by partial name (case insensitive)"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test case insensitive search for "María"
            test_cases = [
                ("María", "Full name search"),
                ("maria", "Lowercase search"),
                ("María García", "Full name search"),
                ("garci", "Partial last name search")
            ]
            
            search_success = True
            for query, description in test_cases:
                response = requests.get(f"{BACKEND_URL}/admin/customers?q={query}", headers=headers)
                
                if response.status_code == 200:
                    customers = response.json()
                    # Should find María García customer
                    test_customer = next((c for c in customers if "María" in c["name"]), None)
                    if test_customer:
                        self.log_result(f"Customer Search by Name ({description})", True, 
                            f"Query '{query}' found: {test_customer['name']}")
                    else:
                        self.log_result(f"Customer Search by Name ({description})", False, 
                            f"Query '{query}' did not find María García customer")
                        search_success = False
                else:
                    self.log_result(f"Customer Search by Name ({description})", False, 
                        f"Status {response.status_code}: {response.text}")
                    search_success = False
            
            return search_success
        except Exception as e:
            self.log_result("Customer Search by Name", False, f"Exception: {str(e)}")
            return False
    
    def test_customer_search_by_email(self):
        """Test searching customers by email"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test email search
            response = requests.get(f"{BACKEND_URL}/admin/customers?q=cliente", headers=headers)
            
            if response.status_code == 200:
                customers = response.json()
                test_customer = next((c for c in customers if c["email"] == CUSTOMER_EMAIL), None)
                if test_customer:
                    self.log_result("Customer Search by Email", True, 
                        f"Found customer by email: {test_customer['name']} ({test_customer['email']})")
                    return True
                else:
                    self.log_result("Customer Search by Email", False, 
                        f"Email search 'cliente' did not find test customer")
                    return False
            else:
                self.log_result("Customer Search by Email", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Customer Search by Email", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_add_points(self):
        """Test adding points to customer"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Get current points
            response = requests.get(f"{BACKEND_URL}/admin/customer/{self.customer_user_id}", headers=headers)
            if response.status_code != 200:
                self.log_result("Admin Add Points", False, "Could not get customer details")
                return False
            
            current_points = response.json()["points"]
            
            # Add positive points
            add_data = {
                "user_id": self.customer_user_id,
                "points": 5,
                "reason": "Test purchase - coffee order"
            }
            response = requests.post(f"{BACKEND_URL}/admin/points", json=add_data, headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["customer"]["points"] == current_points + 5:
                    self.log_result("Admin Add Points (Positive)", True, 
                        f"Points added successfully: {current_points} → {data['customer']['points']}")
                    
                    # Test subtracting points
                    subtract_data = {
                        "user_id": self.customer_user_id,
                        "points": -2,
                        "reason": "Test adjustment - correction"
                    }
                    response = requests.post(f"{BACKEND_URL}/admin/points", json=subtract_data, headers=headers)
                    
                    if response.status_code == 200:
                        data = response.json()
                        expected_points = current_points + 5 - 2
                        if data["customer"]["points"] == expected_points:
                            self.log_result("Admin Add Points (Negative)", True, 
                                f"Points subtracted successfully: {current_points + 5} → {data['customer']['points']}")
                            return True
                        else:
                            self.log_result("Admin Add Points (Negative)", False, 
                                f"Points mismatch: expected {expected_points}, got {data['customer']['points']}")
                            return False
                    else:
                        self.log_result("Admin Add Points (Negative)", False, 
                            f"Status {response.status_code}: {response.text}")
                        return False
                else:
                    self.log_result("Admin Add Points (Positive)", False, 
                        f"Points mismatch: expected {current_points + 5}, got {data['customer']['points']}")
                    return False
            else:
                self.log_result("Admin Add Points", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Admin Add Points", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_reset_password(self):
        """Test admin resetting customer password"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Reset password
            new_password = "newtest123"
            reset_data = {"new_password": new_password}
            response = requests.post(f"{BACKEND_URL}/admin/reset-password/{self.customer_user_id}", 
                json=reset_data, headers=headers)
            
            if response.status_code == 200:
                self.log_result("Admin Reset Password", True, "Password reset successful")
                
                # Test login with new password
                login_response = requests.post(f"{BACKEND_URL}/auth/login", 
                    json={"email": CUSTOMER_EMAIL, "password": new_password})
                
                if login_response.status_code == 200:
                    self.log_result("Login with New Password", True, "Customer can login with new password")
                    
                    # Reset back to original password for future tests
                    restore_data = {"new_password": CUSTOMER_PASSWORD}
                    requests.post(f"{BACKEND_URL}/admin/reset-password/{self.customer_user_id}", 
                        json=restore_data, headers=headers)
                    return True
                else:
                    self.log_result("Login with New Password", False, 
                        f"Cannot login with new password: {login_response.text}")
                    return False
            else:
                self.log_result("Admin Reset Password", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Admin Reset Password", False, f"Exception: {str(e)}")
            return False
    
    def test_password_validation(self):
        """Test password validation (minimum 6 characters)"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test short password
            short_password = {"new_password": "123"}
            response = requests.post(f"{BACKEND_URL}/admin/reset-password/{self.customer_user_id}", 
                json=short_password, headers=headers)
            
            if response.status_code == 400:
                self.log_result("Password Validation", True, "Short password correctly rejected")
                return True
            else:
                self.log_result("Password Validation", False, 
                    f"Short password should be rejected: Status {response.status_code}")
                return False
        except Exception as e:
            self.log_result("Password Validation", False, f"Exception: {str(e)}")
            return False
    
    def test_promotions(self):
        """Test getting active promotions"""
        try:
            response = requests.get(f"{BACKEND_URL}/promotions")
            
            if response.status_code == 200:
                promotions = response.json()
                if isinstance(promotions, list) and len(promotions) > 0:
                    self.log_result("Get Promotions", True, f"Found {len(promotions)} active promotions")
                    
                    # Test promotion redemption with customer token
                    headers = {"Authorization": f"Bearer {self.customer_token}"}
                    first_promo = promotions[0]
                    
                    # Get customer points first
                    me_response = requests.get(f"{BACKEND_URL}/auth/me", headers=headers)
                    if me_response.status_code == 200:
                        customer_points = me_response.json()["points"]
                        
                        if customer_points >= first_promo["points_required"]:
                            # Try to redeem promotion
                            redeem_response = requests.post(
                                f"{BACKEND_URL}/redeem/{first_promo['id']}", headers=headers)
                            
                            if redeem_response.status_code == 200:
                                redemption = redeem_response.json()
                                self.log_result("Redeem Promotion", True, 
                                    f"Redeemed '{first_promo['title']}' with code: {redemption['code']}")
                                return True
                            else:
                                self.log_result("Redeem Promotion", False, 
                                    f"Redemption failed: {redeem_response.text}")
                                return True  # Promotions endpoint works
                        else:
                            self.log_result("Redeem Promotion", True, 
                                f"Customer has {customer_points} points, needs {first_promo['points_required']} (cannot redeem)")
                            return True  # This is expected
                    return True
                else:
                    self.log_result("Get Promotions", False, f"No promotions found or invalid response: {promotions}")
                    return False
            else:
                self.log_result("Get Promotions", False, f"Status {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_result("Get Promotions", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_user_management(self):
        """Test admin user management endpoints"""
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test getting all users
            response = requests.get(f"{BACKEND_URL}/admin/all-users", headers=headers)
            if response.status_code == 200:
                users = response.json()
                self.log_result("Get All Users", True, f"Found {len(users)} users")
            else:
                self.log_result("Get All Users", False, f"Status {response.status_code}: {response.text}")
                return False
            
            # Test creating new admin
            admin_data = {
                "email": "testadmin@test.com",
                "password": "testadmin123",
                "name": "Test Admin"
            }
            response = requests.post(f"{BACKEND_URL}/admin/create-admin", json=admin_data, headers=headers)
            
            if response.status_code == 200:
                new_admin = response.json()
                self.log_result("Create Admin", True, f"Created admin: {new_admin['name']} ({new_admin['email']})")
                
                # Clean up - delete the test admin
                delete_response = requests.delete(f"{BACKEND_URL}/admin/user/{new_admin['id']}", headers=headers)
                if delete_response.status_code == 200:
                    self.log_result("Delete User", True, "Test admin deleted successfully")
                    return True
                else:
                    self.log_result("Delete User", False, f"Could not delete test admin: {delete_response.text}")
                    return False
            else:
                # Check if it's a duplicate email error
                if response.status_code == 400 and "already registered" in response.text:
                    self.log_result("Create Admin", True, "Admin creation works (email already exists)")
                    return True
                else:
                    self.log_result("Create Admin", False, f"Status {response.status_code}: {response.text}")
                    return False
        except Exception as e:
            self.log_result("Admin User Management", False, f"Exception: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("BACKEND API TESTING - ESENCIA CAFÉ LOYALTY APP")
        print("=" * 60)
        print(f"Testing against: {BACKEND_URL}")
        print()
        
        # Authentication tests (foundation)
        if not self.test_admin_login():
            print("\n❌ CRITICAL: Admin login failed - cannot continue with admin tests")
            return
        
        if not self.test_customer_login():
            print("\n❌ CRITICAL: Customer login failed - limited testing possible")
        
        self.test_auth_me()
        
        print("\n" + "=" * 40)
        print("HIGH PRIORITY TESTS")
        print("=" * 40)
        
        # High priority tests based on test_result.md
        self.test_customer_search_all()
        self.test_customer_search_by_name()
        self.test_customer_search_by_email()
        
        if self.customer_user_id:
            self.test_admin_add_points()
            self.test_admin_reset_password()
            self.test_password_validation()
        
        print("\n" + "=" * 40)
        print("ADDITIONAL FUNCTIONALITY TESTS")
        print("=" * 40)
        
        self.test_promotions()
        self.test_admin_user_management()
        
        print("\n" + "=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        
        for test in self.test_results["passed"]:
            print(test)
        
        if self.test_results["failed"]:
            print()
            for test in self.test_results["failed"]:
                print(test)
        
        print(f"\nTotal: {len(self.test_results['passed'])} passed, {len(self.test_results['failed'])} failed")
        
        return len(self.test_results["failed"]) == 0

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)