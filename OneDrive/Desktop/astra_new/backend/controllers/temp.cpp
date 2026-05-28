#include <iostream>
#include <cstdlib>
#include <ctime>
using namespace std;

int main() {
    string charsa = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    int length = 10;

    srand(time(0));

    for(int i = 0; i < length; i++) {
        cout << chars[rand() % chars.length()];
    }

    return 0;
}