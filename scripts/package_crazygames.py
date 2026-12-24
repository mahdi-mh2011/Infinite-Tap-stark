import os
import zipfile

def package_game():
    dist_dir = 'dist'
    public_dir = 'public'
    zip_path = os.path.join(public_dir, 'infinite-tap-crazygames.zip')

    if not os.path.exists(dist_dir):
        print("dist directory not found. Skipping zip packaging.")
        return

    os.makedirs(public_dir, exist_ok=True)

    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(dist_dir):
            for file in files:
                if file.endswith('.zip'):
                    continue
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, dist_dir)
                zipf.write(file_path, arcname)

    print(f"Successfully created CrazyGames package at: {zip_path} ({os.path.getsize(zip_path)} bytes)")

if __name__ == '__main__':
    package_game()
